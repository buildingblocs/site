# CMS-driven navbar

## Intent
Editors control the navbar menu from Sanity. Dropdowns can fill themselves from events or from a
page's sub-pages, so Events is not a one-off.

## Goals
- Menu entries, their order and their dropdown contents come from `siteInfo.nav.items`.
- One dropdown type handles manual, sub-page and event contents.

## Non-goals
- No hardcoded fallback menu. The list will always be populated.
- No event filtering or limit. All events show; old ones are deleted yearly.
- No nesting beyond one dropdown level.
- No change to the logo, banner, featured pill, footer or visual design. With the content below
  entered, the navbar looks and behaves exactly as it does today.

## Approaches
1. **One dropdown type with a "Fill from" setting (chosen).** Shared fields live in one place and
   manual links mix with automatic ones.
2. A separate type per source. Clearer "Add item" menu, but repeats the shared fields.
3. Whole menu built from the page tree. Less to edit, but editors lose control of the menu.

## Schema (`site-studio/schemaTypes/siteInfo.ts`)
Replace `nav.navItem` with `nav.items`, an array of two object types.

**navLink:** `label` (required) and `createLinkFields()` (link required).

**navDropdown:**

| Field | Notes |
|---|---|
| `label` | required |
| `fill` | radio: `none` (default), `pages`, `events` |
| `parentPage` | reference to `page`; shown and required when `fill` is `pages` |
| `extraLinks` | array of `navLink`, shown as ordinary entries after any filled ones (like "Archive") |
| `moreLink` | optional `navLink`, its own section with an arrow, semibold on desktop (like "Past Events") |
| `seeAllLabel`, `seeAllLink` | its own section with an arrow, normal weight (like "Pages in Events"). With `fill` `pages` or `events` the label alone is enough: it points to the parent page or `/events`, and the link is hidden. With `none` the link is required. (Two flat fields so Studio can hide the link based on `fill`) |
| `emptyState` | optional object: `message`, `description`, optional link. Shown when the fill produces nothing |

Both types need a Studio preview showing the label and what kind of entry it is.

## Site
- Turn `nav.items` into plain data at build time (`{label, href, external, desc}`, grouped for
  dropdowns), in `layout.astro` or a helper in `lib/`, and pass that to `Nav`. Manual links go
  through `getLinkResolver()`; links that resolve to nothing are dropped.
- Extend the `getSiteData` types as needed. It already fetches all of `nav`, plus pages and events.
- `pages` fill: direct children of `parentPage`, in the same order as the sidebar. Reuse
  `getDirectChildren` from `lib/pages.ts`. Description is the page's `desc`, clamped to two lines.
- `events` fill: every event with a slug, in `EVENT_ORDER`. Description is the excerpt matching the
  event's status, as today.
- `component.tsx` renders from the data. All hardcoded entries, including the "Coming soon" Notion
  URL, go. `NavDropdownLink` takes a finished `href` (drop `parent`), and the unused `link` prop on
  `NavDropdown` goes. External links in the menu open in a new tab with no icon, as "Coming soon"
  does today.
- Desktop and mobile keep their current markup and classes. A dropdown has up to three sections
  (entries, more link, see all), with today's separator only between sections that are present.
  "Entries" are the filled items plus `extraLinks`, or the empty state.

## Content to enter in Studio
| Entry | Setup |
|---|---|
| Our Partners | link to the partners page |
| About Us | dropdown, fill `none`; extra link Archive (no description); see all "Pages in About Us" linking to the About Us page |
| Events | dropdown, fill `events`; more link "Past Events" to the Archive page; see all "Pages in Events"; empty state "Coming soon" / "Join the newsletter to get notified" / the Notion URL |

"Our Partners", "About Us" and "Archive" all exist as page documents (checked 2026-12-02). No
`nav.navItem` value is stored, so there is nothing to remove. Banner and featured link are untouched.

## Rollout
`site` and `site-studio` are separate repos.
1. Ship the Studio change (pushing `master` deploys it).
2. Enter and publish the menu.
3. Ship the site change. Doing this before step 2 gives an empty menu.

Regenerate `schema.json` and `sanity.types.ts` (`sanity schema extract`, `sanity typegen generate`)
and copy the types to `site/src/sanity.types.ts`; the two files are identical today.

## Verification
`pnpm build` in `site` (runs `astro check`) and in `site-studio`; check the menu on desktop and
mobile, including an empty events list and a deleted link target. Compare screenshots of both
dropdowns and the mobile sheet against the current site.

## Calls made while writing (check these)
- "See all" points at the dropdown's source automatically when filled, because `/events` is not a
  document an editor can pick.
- The empty state is an optional field, for the gap after the yearly event cleanup.
- Sub-page entries use the page's `desc`, clamped to two lines.

## Left to the builder
Helper naming and placement, Studio field descriptions, preview wording.
