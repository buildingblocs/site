// Reads the organisers database from Notion at build time.
// Relative imports only, so the tests can load this file straight into Node.
import { Client } from "@notionhq/client";
import sharp from "sharp";
import { parseDatabaseId, sortMembers, toMember } from "./team.ts";
import type { NotionPage, TeamMember } from "./team.ts";

// The parts of the Notion client we use, so tests can pass a fake.
export interface NotionLike {
    databases: { retrieve(args: { database_id: string }): Promise<any> };
    dataSources: {
        query(args: { data_source_id: string; start_cursor?: string; page_size?: number }): Promise<any>;
    };
}

// Notion API 2025-09-03: a database holds data sources, and rows are queried from the data source.
// A query returns at most 100 rows, so keep following the cursor.
export async function fetchAllRows(client: NotionLike, databaseId: string): Promise<NotionPage[]> {
    const database = await client.databases.retrieve({ database_id: databaseId });
    const dataSourceId = database?.data_sources?.[0]?.id;
    if (!dataSourceId) {
        throw new Error(`Notion database ${databaseId} has no data source to read from.`);
    }

    const rows: NotionPage[] = [];
    let cursor: string | undefined;
    do {
        const response = await client.dataSources.query({
            data_source_id: dataSourceId,
            page_size: 100,
            ...(cursor ? { start_cursor: cursor } : {}),
        });
        rows.push(...response.results);
        cursor = response.has_more ? response.next_cursor ?? undefined : undefined;
    } while (cursor);
    return rows;
}

// Image formats the build can convert. sharp reports AVIF as "heif" with av1 compression;
// other HEIF (iPhone HEIC photos) can't be converted here.
const CONVERTIBLE = new Set(["jpeg", "png", "webp", "gif", "tiff", "svg"]);

// A photo that can't be used should show the blank photo, not fail the whole deploy.
// Astro downloads and converts the photo again later in the build, where errors can't be caught,
// so check here everything that would fail there: https only (every redirect too), and a format it converts.
export async function photoIsReachable(url: string, fetchFn: typeof fetch = fetch): Promise<boolean> {
    try {
        let current = url;
        for (let hops = 0; hops < 5; hops++) {
            if (new URL(current).protocol !== "https:") return false;
            const response = await fetchFn(current, { redirect: "manual" });
            const location = response.headers.get("location");
            if (response.status >= 300 && response.status < 400 && location) {
                await response.body?.cancel();
                current = new URL(location, current).href;
                continue;
            }
            if (!response.ok || !(response.headers.get("content-type") ?? "").startsWith("image/")) {
                await response.body?.cancel();
                return false;
            }
            const meta = await sharp(Buffer.from(await response.arrayBuffer())).metadata();
            return CONVERTIBLE.has(meta.format ?? "") || (meta.format === "heif" && meta.compression === "av1");
        }
        return false;
    } catch {
        return false;
    }
}


// The preview site doesn't download photos to check them: that took ~10 s for a full team and
// could time out a Netlify function. Netlify's image service fetches each photo itself when the
// page is viewed, so a broken photo just shows as broken in preview. The public build keeps the
// full check (photoIsReachable).
export async function photoLooksUsable(url: string): Promise<boolean> {
    try {
        return new URL(url).protocol === "https:";
    } catch {
        return false;
    }
}

export type ResolvedMember = TeamMember & { photoOk: boolean };

async function fetchMembers(input: string, auth: string | undefined): Promise<TeamMember[]> {
    const databaseId = parseDatabaseId(input);
    if (!databaseId) {
        throw new Error(`Our Team block: "${input}" is not a Notion database ID or link.`);
    }
    if (!auth) {
        throw new Error(`Our Team block needs NOTION_TOKEN to read Notion database ${databaseId}. Set it in Netlify (or your shell for local builds).`);
    }

    let rows: NotionPage[];
    try {
        rows = await fetchAllRows(new Client({ auth }) as unknown as NotionLike, databaseId);
    } catch (err) {
        const reason = err instanceof Error ? err.message : String(err);
        throw new Error(`Our Team block could not read Notion database ${databaseId}: ${reason}. Check the database is shared with the Notion integration whose token is in NOTION_TOKEN.`);
    }
    return sortMembers(rows.map(toMember).filter((m): m is TeamMember => m !== null));
}

// Photo reachability is resolved once per team load, so a cached entry never re-downloads the photos.
export async function resolveMembers(
    members: TeamMember[],
    check: (url: string) => Promise<boolean> = photoIsReachable,
): Promise<ResolvedMember[]> {
    return Promise.all(
        members.map(async (member) => ({
            ...member,
            photoOk: member.photoUrl ? await check(member.photoUrl) : false,
        })),
    );
}

// Pages that show the same database share one fetch. An entry older than maxAgeMs is refetched,
// which the preview server uses to stay under the photo URLs' expiry.
const teams = new Map<string, { team: Promise<ResolvedMember[]>; at: number }>();

export function isFresh(entry: { at: number }, maxAgeMs: number, now: number): boolean {
    return now - entry.at < maxAgeMs;
}

export function getTeam(
    input: string,
    {
        maxAgeMs = Infinity,
        now = Date.now,
        token,
        load = (id: string) => fetchMembers(id, token),
        checkPhoto = photoIsReachable,
    }: {
        // Passed in by the caller from astro:env, never read here: reading it from
        // import.meta.env would copy the token into the server bundle.
        token?: string;
        maxAgeMs?: number;
        now?: () => number;
        load?: (input: string) => Promise<TeamMember[]>;
        checkPhoto?: (url: string) => Promise<boolean>;
    } = {},
): Promise<ResolvedMember[]> {
    const key = parseDatabaseId(input) ?? input;
    const time = now();
    let entry = teams.get(key);
    if (!entry || !isFresh(entry, maxAgeMs, time)) {
        const created = {
            team: load(input).then((members) => resolveMembers(members, checkPhoto)),
            at: time,
        };
        entry = created;
        teams.set(key, created);
        // A failed load must not be served from the cache until it expires.
        created.team.catch(() => {
            if (teams.get(key) === created) teams.delete(key);
        });
    }
    return entry.team;
}
