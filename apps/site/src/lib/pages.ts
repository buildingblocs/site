import type { SanityClient } from "@sanity/client";
import type { Page } from "@bbcs/sanity-types";
import { stegaClean } from "@sanity/client/stega";
import { cached } from "@/lib/cache";
import { trimSlug } from "@/lib/utils";
import { getSiteData } from "@/lib/site";

export type SanityPage = {
    _id: string;
    title: string;
    desc?: string;
    showList?: boolean;
    docsMode?: boolean;
    sidebarOrder?: number;
    parent?: {
        _ref?: string;
    };
    slug?: {
        current?: string;
    };
    useImageHero?: boolean;
    imageHero?: Array<any>;
    shareImage?: any;
    content?: any;
    contentWidth?: Page["contentWidth"];
    // set on the stand-in for an event that has pages inside it
    isEvent?: boolean;
};

// An event, as far as the pages inside it care.
export type PageEvent = { _id: string; name?: string; slug?: { current?: string } };

export interface PageBreadcrumb {
    name: string;
    link: string;
}

export interface ChildPageSummary {
    title: string;
    desc?: string;
    slug: { current: string };
}

export interface FooterLink {
    title: string;
    url: string;
}

export interface FooterSection {
    title: string;
    url: string;
    children: FooterLink[];
}

// Full pages, with content. Only the page routes need this.
export const fetchRawPages = cached(async (client): Promise<SanityPage[]> => {
    // A partnersBlock only stores a reference to an event; load that event's sponsors.
    const partnersBlock = `_type == "partnersBlock" => {
        ...,
        eventRef->{
            name,
            sponsors[]{
                _key,
                tier,
                sponsor->{
                    _id,
                    name,
                    logo,
                    link,
                    description
                }
            }
        }
    }`;

    const rawPages = await client.fetch<SanityPage[]>(`
        *[_type == "page"]{
            ...,
            content[]{
                ...,
                ${partnersBlock},
                _type == "columnLayout" => {
                    columns[]{
                        ...,
                        content[]{
                            ...,
                            ${partnersBlock}
                        }
                    }
                }
            }
        }
    `);
    return rawPages || [];
});

export interface PageRouteProps {
    pageData: SanityPage;
    breadcrumbs: PageBreadcrumb[];
    childPages: ChildPageSummary[];
    docs: DocsSection | null;
    currentUrl: string;
}

// Events join the map so that pages can sit inside them, under /events/<slug>.
export function buildPageMap(pages: SanityPage[], events: PageEvent[] = []): Map<string, SanityPage> {
    const parents = events.flatMap((event): SanityPage[] => {
        const slug = trimSlug(event.slug?.current ?? "");
        if (!slug) return [];
        return [{ _id: event._id, title: event.name ?? "", slug: { current: `events/${slug}` }, isEvent: true }];
    });
    return new Map([...parents, ...pages].map((page) => [page._id, page]));
}

// The page and all its ancestors, outermost first.
export function getPageHierarchyChain(
    page: SanityPage,
    pageMap: Map<string, SanityPage>
): SanityPage[] {
    const chain: SanityPage[] = [];
    const visited = new Set<string>();
    let current: SanityPage | undefined = page;

    while (current) {
        if (visited.has(current._id)) {
            console.warn(
                `Circular reference detected in page parent hierarchy for page ID: ${current._id}`
            );
            break;
        }
        visited.add(current._id);
        chain.unshift(current);

        const parentId: string | undefined = current.parent?._ref;
        current = parentId ? pageMap.get(parentId) : undefined;
    }

    return chain;
}

// URL path without a leading slash; "" is the home page.
function getPathFromChain(chain: SanityPage[]): string {
    return chain
        .map((page) => trimSlug(page.slug?.current ?? ""))
        .filter(Boolean)
        .join("/");
}

export function computePagePathsAndHierarchy(rawPages: SanityPage[], events: PageEvent[] = []) {
    const pageMap = buildPageMap(rawPages, events);
    const pagePaths = new Map<string, string>();
    const pageHierarchy = new Map<string, SanityPage[]>();

    pageMap.forEach((page) => {
        const chain = getPageHierarchyChain(page, pageMap);
        pageHierarchy.set(page._id, chain);
        pagePaths.set(page._id, getPathFromChain(chain));
    });

    return { pageMap, pagePaths, pageHierarchy };
}

const toUrl = (page: SanityPage, pagePaths: Map<string, string>): string =>
    `/${pagePaths.get(page._id) ?? ""}`;

// Pages with a "Sidebar order" come first, in that order; the rest keep their usual order.
const byOrder = (a: SanityPage, b: SanityPage) =>
    (a.sidebarOrder ?? Infinity) - (b.sidebarOrder ?? Infinity) || 0;

export const getDirectChildren = (page: SanityPage, rawPages: SanityPage[]) =>
    rawPages.filter((child) => child.parent?._ref === page._id).sort(byOrder);

export function getBreadcrumbsForPage(
    page: SanityPage,
    pageHierarchy: Map<string, SanityPage[]>,
    pagePaths: Map<string, string>
): PageBreadcrumb[] {
    const chain = pageHierarchy.get(page._id) || [page];
    const crumbs = chain.map((chainItem, index) => {
        const isLast = index === chain.length - 1;
        return {
            name: chainItem.title,
            link: isLast ? "" : toUrl(chainItem, pagePaths),
        };
    });
    return chain[0]?.isEvent ? [{ name: "Events", link: "/events" }, ...crumbs] : crumbs;
}

export function getChildPagesForPage(
    page: SanityPage,
    rawPages: SanityPage[],
    pagePaths: Map<string, string>
): ChildPageSummary[] {
    if (!page.showList) return [];

    return getDirectChildren(page, rawPages).map((child) => ({
        title: child.title,
        desc: child.desc,
        slug: { current: toUrl(child, pagePaths) },
    }));
}

export function buildFooterPageLinks(
    rawPages: SanityPage[],
    events: { name: string; slug: { current: string } }[]
) {
    const { pagePaths } = computePagePathsAndHierarchy(rawPages);

    const standaloneLinks: FooterLink[] = [];
    const sections: FooterSection[] = [];

    const topLevelPages = rawPages.filter((page) => !page.parent?._ref);

    topLevelPages.forEach((page) => {
        const url = toUrl(page, pagePaths);
        const title = url === "/" ? "Home" : page.title;
        const children = getDirectChildren(page, rawPages);

        if (children.length > 0) {
            sections.push({
                title,
                url,
                children: children.map((child) => ({
                    title: child.title,
                    url: toUrl(child, pagePaths),
                })),
            });
        } else {
            standaloneLinks.push({ title, url });
        }
    });

    sections.push({
        title: "Events",
        url: "/events",
        children: (events || []).map((event) => ({
            title: event.name,
            url: `/events/${trimSlug(event.slug.current)}`,
        })),
    });

    const homeIndex = standaloneLinks.findIndex(
        (link) => stegaClean(link.title).toLowerCase() === "home" || link.url === "/"
    );

    let finalStandaloneLinks: FooterLink[] = [];
    if (homeIndex !== -1) {
        const [homeLink] = standaloneLinks.splice(homeIndex, 1);
        finalStandaloneLinks = [homeLink, ...standaloneLinks];
    } else {
        finalStandaloneLinks = [{ title: "Home", url: "/" }, ...standaloneLinks];
    }

    return { standaloneLinks: finalStandaloneLinks, sections };
}

export interface DocsNode {
    title: string;
    url: string;
    children: DocsNode[];
}

export interface DocsSection {
    // the top of the section, which has "Documentation section" ticked
    root: DocsNode;
    // every page in reading order (root first), for Previous / Next
    flat: Array<{ title: string; url: string }>;
}

// The documentation section a page belongs to: the closest page above it (or itself)
// that has "Documentation section" ticked. null for ordinary pages.
export function getDocsSection(
    page: SanityPage,
    pageHierarchy: Map<string, SanityPage[]>,
    rawPages: SanityPage[],
    pagePaths: Map<string, string>
): DocsSection | null {
    const chain = pageHierarchy.get(page._id) ?? [page];
    const rootPage = [...chain].reverse().find((p) => p.docsMode);
    if (!rootPage) return null;

    const visited = new Set<string>();
    const build = (current: SanityPage): DocsNode => {
        visited.add(current._id);
        return {
            title: current.title,
            url: toUrl(current, pagePaths),
            children: getDirectChildren(current, rawPages)
                .filter((child) => !visited.has(child._id))
                .map(build),
        };
    };

    const root = build(rootPage);
    const flat: DocsSection["flat"] = [];
    const walk = (node: DocsNode) => {
        flat.push({ title: node.title, url: node.url });
        node.children.forEach(walk);
    };
    walk(root);

    return { root, flat };
}

export async function pageRoutes(
    client: SanityClient,
): Promise<Array<{ params: { slug: string | undefined }; props: PageRouteProps }>> {
    const rawPages = await fetchRawPages(client);

    if (!rawPages || rawPages.length === 0) {
        return [];
    }

    const { events } = await getSiteData(client);
    const { pagePaths, pageHierarchy } = computePagePathsAndHierarchy(rawPages, events);

    return rawPages.map((page) => {
        const fullPath = pagePaths.get(page._id) || "";
        const paramSlug = fullPath === "" ? undefined : fullPath;

        const breadcrumbs = getBreadcrumbsForPage(page, pageHierarchy, pagePaths);
        const docs = getDocsSection(page, pageHierarchy, rawPages, pagePaths);
        // the top of a documentation section lists its pages when it has no content of its own
        const childPages = getChildPagesForPage(
            docs && page.docsMode ? { ...page, showList: true } : page,
            rawPages,
            pagePaths,
        );

        return {
            params: {
                slug: paramSlug,
            },
            props: {
                pageData: page,
                breadcrumbs,
                childPages,
                docs,
                currentUrl: `/${fullPath}`,
            },
        };
    });
}
