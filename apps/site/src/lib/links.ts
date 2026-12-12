import type { SanityClient } from "@sanity/client";
import { computePagePathsAndHierarchy } from "@/lib/pages";
import { getSiteData } from "@/lib/site";
import { cached } from "@/lib/cache";

// What a link looks like in the CMS. `href` (rich text) and `link` (buttons, image
// covers) are the older single-URL fields, still honoured for content not yet re-linked.
export type LinkValue = {
    isInternal?: boolean;
    externalLink?: string;
    internalLink?: { _ref?: string } | null;
    href?: string;
    link?: string;
};

export type ResolvedLink = { href: string; external: boolean };

const SITE_HOST = new URL(import.meta.env.SITE ?? "https://buildingblocs.sg").hostname;

// document id -> URL, for every page and event
const getTargets = cached(async (client) => {
    const { pages, events } = await getSiteData(client);
    const map = new Map<string, string>();

    const { pagePaths } = computePagePathsAndHierarchy(pages, events);
    pagePaths.forEach((path, id) => map.set(id, `/${path}`));
    for (const event of events) {
        if (event.slug.current) map.set(event._id, `/events/${event.slug.current}`);
    }
    return map;
});

export function isExternalUrl(href: string): boolean {
    if (/^(mailto|tel):/i.test(href)) return true;
    if (!/^(https?:)?\/\//i.test(href)) return false;
    try {
        return new URL(href, "https://x.invalid").hostname !== SITE_HOST;
    } catch {
        return true;
    }
}

// Returns a function that turns a CMS link into a URL, or null when it has nowhere to go
// (empty, or pointing at a page that has since been deleted).
export async function getLinkResolver(client: SanityClient) {
    const map = await getTargets(client);

    return (value: LinkValue | string | null | undefined): ResolvedLink | null => {
        if (!value) return null;
        if (typeof value === "string") {
            return { href: value, external: isExternalUrl(value) };
        }

        if (value.isInternal) {
            const href = value.internalLink?._ref && map.get(value.internalLink._ref);
            return href ? { href, external: false } : null;
        }

        const href = value.externalLink || value.href || value.link;
        return href ? { href, external: isExternalUrl(href) } : null;
    };
}
