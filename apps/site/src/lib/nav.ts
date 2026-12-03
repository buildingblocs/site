// Turns the navbar menu from the CMS into plain data for the Nav island.
// Only `import type` here, so the tests can load this file straight into Node.
import type { SiteInfo } from "@bbcs/sanity-types";
import type { LinkValue, ResolvedLink } from "@/lib/links";
import type { SiteEvent } from "@/lib/site";

export type NavEntry = { key: string; label: string; href: string; external: boolean; desc: string; clamp: boolean };
export type NavAction = { label: string; href: string; external: boolean };
export type NavEmpty = { message: string; desc: string; href: string | null; external: boolean };
export type NavMenuItem =
    | ({ kind: "link"; key: string } & NavAction)
    | {
          kind: "dropdown";
          key: string;
          label: string;
          entries: NavEntry[];
          empty: NavEmpty | null;
          more: NavAction | null;
          seeAll: NavAction | null;
      };
export type NavContext = {
    resolve: (value: LinkValue | null | undefined) => ResolvedLink | null;
    events: SiteEvent[];
    getPage: (id: string) => {
        href: string;
        children: Array<{ id: string; title: string; desc?: string; href: string }>;
    } | null;
};

type SiteNavItem = NonNullable<NonNullable<SiteInfo["nav"]>["items"]>[number];
type Dropdown = Extract<SiteNavItem, { _type: "navDropdown" }>;

// A labelled link, or null when it has no label or nowhere to go.
function toAction(value: (LinkValue & { label?: string }) | undefined, ctx: NavContext): NavAction | null {
    const target = value?.label ? ctx.resolve(value) : null;
    return target ? { label: value!.label!, ...target } : null;
}

function eventEntries(events: SiteEvent[]): NavEntry[] {
    return events.flatMap((event) => {
        const slug = event.slug?.current;
        if (!slug) return [];
        const excerpt = event.status && event.excerpts?.[`${event.status}Excerpt`];
        return [
            {
                key: event._id,
                label: event.name ?? "",
                href: `/events/${slug}`,
                external: false,
                desc: excerpt || "",
                clamp: false,
            },
        ];
    });
}

function toDropdown(item: Dropdown, ctx: NavContext): NavMenuItem | null {
    const parent = item.fill === "pages" ? ctx.getPage(item.parentPage?._ref ?? "") : null;

    let filled: NavEntry[] = [];
    if (item.fill === "events") filled = eventEntries(ctx.events);
    if (parent) {
        filled = parent.children.map((child) => ({
            key: child.id,
            label: child.title,
            href: child.href,
            external: false,
            desc: child.desc ?? "",
            clamp: true,
        }));
    }

    const extras = (item.extraLinks ?? []).flatMap((link) => {
        const action = toAction(link, ctx);
        return action ? [{ key: link._key, ...action, desc: "", clamp: false }] : [];
    });
    const entries = [...filled, ...extras];

    const isFilled = item.fill === "events" || item.fill === "pages";
    let empty: NavEmpty | null = null;
    if (isFilled && filled.length === 0 && item.emptyState?.message) {
        const target = ctx.resolve(item.emptyState);
        empty = {
            message: item.emptyState.message,
            desc: item.emptyState.description ?? "",
            href: target?.href ?? null,
            external: target?.external ?? false,
        };
    }

    let seeAllTarget: ResolvedLink | null;
    if (item.fill === "events") seeAllTarget = { href: "/events", external: false };
    else if (item.fill === "pages") seeAllTarget = parent && { href: parent.href, external: false };
    else seeAllTarget = ctx.resolve(item.seeAllLink);
    const seeAll = item.seeAllLabel && seeAllTarget ? { label: item.seeAllLabel, ...seeAllTarget } : null;

    const more = toAction(item.moreLink, ctx);

    if (!item.label || (!entries.length && !empty && !more && !seeAll)) return null;
    return { kind: "dropdown", key: item._key, label: item.label, entries, empty, more, seeAll };
}

export function buildNavMenu(items: SiteNavItem[] | null | undefined, ctx: NavContext): NavMenuItem[] {
    return (items ?? []).flatMap((item): NavMenuItem[] => {
        if (item._type === "navDropdown") {
            const dropdown = toDropdown(item, ctx);
            return dropdown ? [dropdown] : [];
        }
        const action = toAction(item, ctx);
        return action ? [{ kind: "link", key: item._key, ...action }] : [];
    });
}
