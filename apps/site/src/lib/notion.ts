// Reads the organisers database from Notion at build time.
// Relative imports only, so the tests can load this file straight into Node.
import { Client } from "@notionhq/client";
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

// A broken photo link should show the blank photo, not fail the whole deploy.
export async function photoIsReachable(url: string, fetchFn: typeof fetch = fetch): Promise<boolean> {
    try {
        // GET, because some hosts refuse HEAD.
        const response = await fetchFn(url);
        await response.body?.cancel();
        return response.ok && (response.headers.get("content-type") ?? "").startsWith("image/");
    } catch {
        return false;
    }
}

function token(): string | undefined {
    return (import.meta as any).env?.NOTION_TOKEN ?? process.env.NOTION_TOKEN;
}

async function loadTeam(input: string): Promise<TeamMember[]> {
    const databaseId = parseDatabaseId(input);
    if (!databaseId) {
        throw new Error(`Our Team block: "${input}" is not a Notion database ID or link.`);
    }
    const auth = token();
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

// Pages that show the same database share one fetch.
const teams = new Map<string, Promise<TeamMember[]>>();

export function getTeam(input: string): Promise<TeamMember[]> {
    const key = parseDatabaseId(input) ?? input;
    let team = teams.get(key);
    if (!team) {
        team = loadTeam(input);
        teams.set(key, team);
    }
    return team;
}
