import type { SanityClient } from "@sanity/client";
import { buildNavMenu, type NavMenuItem } from "@/lib/nav";
import { getLinkResolver } from "@/lib/links";
import { computePagePathsAndHierarchy, getDirectChildren } from "@/lib/pages";
import { getSiteData } from "@/lib/site";

// The navbar menu as set up under Site Information in the CMS.
export async function getNavMenu(client: SanityClient): Promise<NavMenuItem[]> {
    const { pages, events, siteInfo } = await getSiteData(client);
    const { pageMap, pagePaths } = computePagePathsAndHierarchy(pages, events);
    const href = (id: string) => `/${pagePaths.get(id) ?? ""}`;

    return buildNavMenu(siteInfo?.nav?.items, {
        resolve: await getLinkResolver(client),
        events,
        getPage: (id) => {
            const page = pageMap.get(id);
            if (!page) return null;
            return {
                href: href(id),
                children: getDirectChildren(page, pages).map((child) => ({
                    id: child._id,
                    title: child.title,
                    desc: child.desc,
                    href: href(child._id),
                })),
            };
        },
    });
}
