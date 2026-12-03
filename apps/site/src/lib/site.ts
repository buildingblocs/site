import type { SanityClient } from "@sanity/client";
import type { SanityImageSource } from "@sanity/image-url";
import type { Event, SiteInfo } from "@bbcs/sanity-types";
import { EVENT_ORDER } from "@/lib/events";
import { cached } from "@/lib/cache";
import { trimSlug } from "@/lib/utils";
import type { SanityPage } from "@/lib/pages";

export type SiteEvent = Pick<Event, "_id" | "name" | "excerpts" | "status" | "slug">;

// Everything the layout, footer and link resolver need, in one request. Pages come without
// their content, which only the page routes load (see fetchRawPages).
export const getSiteData = cached(async (client) => {
    const data = await client.fetch<{
        pages: SanityPage[] | null;
        events: SiteEvent[] | null;
        siteInfo: {
            nav?: SiteInfo["nav"];
            social?: NonNullable<SiteInfo["footer"]>["social"];
            defaultShareImage?: { asset?: SanityImageSource };
        } | null;
    }>(`{
        "pages": *[_type == "page"]{ _id, title, desc, showList, slug, parent, docsMode, sidebarOrder },
        "events": *[_type == "event" && defined(slug.current)] | ${EVENT_ORDER} {
            _id, name, excerpts, status, slug
        },
        "siteInfo": *[_type == "siteInfo"][0]{
            nav,
            "social": footer.social,
            defaultShareImage
        }
    }`);

    return {
        pages: data.pages ?? [],
        events: (data.events ?? []).map((event) => ({
            ...event,
            slug: { _type: "slug" as const, current: trimSlug(event.slug?.current ?? "") },
        })),
        siteInfo: data.siteInfo,
    };
});
