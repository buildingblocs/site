# CMS-driven Navbar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Editors control the navbar menu from Sanity, with dropdowns that can fill from events or a page's sub-pages.

**Architecture:** A `nav.items` array on `siteInfo` replaces `nav.navItem`. A pure function turns it into plain data at build time, and the `Nav` React island only renders that data.

**Tech Stack:** Sanity 6 (studio), Astro 7 + React 19 (site), Node 24 `node --test`, Playwright (already a dev dependency).

**Spec:** `/home/ubuntu/bbcs/site/docs/superpowers/specs/2026-12-02-cms-navbar-design.md`

## Global Constraints
- Two separate git repos: `/home/ubuntu/bbcs/site` (branch `main`) and `/home/ubuntu/bbcs/site-studio` (branch `master`). Work on a `cms-navbar` branch in each. **Never push**: pushing `master` deploys the Studio.
- No hardcoded fallback menu. No event filtering or limit. One dropdown level.
- With the spec's content entered, the navbar looks and behaves exactly as today. Logo, banner, featured pill and footer do not change.
- No new dependencies.
- Style: `site-studio` uses its Prettier config (no semicolons, single quotes); `site` uses 4 spaces, double quotes, semicolons.
- Commits end with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- Baseline on 2026-12-02: `pnpm build` passes in both repos and `npx tsc --noEmit` passes in the studio. `eslint` in the studio already crashes (TypeScript 7 incompatibility); do not use it as a check or try to fix it.

## Review Focus
1. A menu link whose target page was deleted: that link disappears, with no dead `href`.
2. A dropdown whose parent page was deleted: no filled entries, no "see all", empty state if set.
3. Optional objects Studio auto-creates but nobody filled (`moreLink: {isInternal: false}`): no section, no stray separator.
4. A dropdown with nothing to show at all: it is left out of the menu.
5. `nav.items` missing (before content is entered): the build succeeds with an empty menu.

---

### Task 1: Studio schema and generated types

**Files:**
- Create: `site-studio/components/nav.ts`
- Modify: `site-studio/schemaTypes/siteInfo.ts` (replace the whole `navItem` object), `site-studio/schemaTypes/page.ts` (`sidebarOrder` description)
- Regenerate: `site-studio/schema.json`, `site-studio/sanity.types.ts`; copy the latter to `site/src/sanity.types.ts`

**Interfaces:**
- Consumes: `createLinkFields({required})` from `components/link.ts`.
- Produces: `export const navItemsField` (field `items`, title "Menu", array of `navLink` | `navDropdown`), used as a member of `nav.fields`. Stored shape:
  - `navLink`: `{_key, _type: 'navLink', label, isInternal, externalLink?, internalLink?}`
  - `navDropdown`: `{_key, _type: 'navDropdown', label, fill: 'none'|'pages'|'events', parentPage?, extraLinks?: navLink[], moreLink?: {label?, ...link}, seeAllLabel?, seeAllLink?: {...link}, emptyState?: {message?, description?, ...link}}`

- [ ] **Step 1:** `git checkout -b cms-navbar` in `site-studio`.
- [ ] **Step 2:** Write `components/nav.ts` with `defineField` / `defineArrayMember`:
  - `navLink` (items array and `extraLinks`): `label` required, plus `createLinkFields()` (required).
  - `fill`: radio, titles "Nothing" / "Sub-pages of a page" / "Events", `initialValue: 'none'`.
  - `parentPage`: reference to `page`; hidden unless `fill === 'pages'`; required when shown.
  - `moreLink`: object with `label` and `createLinkFields({required: false})`. **No required rule on its inner fields**, because Studio can auto-create the object from nested initial values. Validate on the object: if any of label / `externalLink` / `internalLink` is set, both a label and the selected kind of target are needed.
  - `seeAllLabel`: string. `seeAllLink`: object of `createLinkFields({required: false})`, hidden unless `fill` is `none`; custom rule: when `fill` is `none` and `seeAllLabel` is set, the selected kind of target is required.
  - `emptyState`: object with `message`, `description`, `createLinkFields({required: false})`; hidden when `fill` is `none`; no required rules.
  - Previews: title is `label`; subtitle "Link" for `navLink`; for `navDropdown` "Dropdown", "Dropdown: sub-pages of <parent title>" or "Dropdown: events".
- [ ] **Step 3:** In `siteInfo.ts` replace the `navItem` object with `navItemsField`. In `page.ts` change the `sidebarOrder` description to say it orders pages "in the sidebar, in directory lists and in navbar dropdowns".
- [ ] **Step 4:** Regenerate and copy (this reproduces the committed files exactly on an unchanged schema):
```bash
cd /home/ubuntu/bbcs/site-studio
npx --no-install sanity schema extract --force
npx --no-install sanity typegen generate
cp sanity.types.ts ../site/src/sanity.types.ts
```
- [ ] **Step 5:** Run `npx --no-install tsc --noEmit && pnpm build` in the studio and `pnpm build` in the site. Expected: all pass. `grep -c navItem sanity.types.ts` prints `0`.
- [ ] **Step 6:** With `pnpm dev` in the studio, open Site Information > Navigation Bar. Check the field hiding and validation above, and that a new dropdown with only a label shows no error on "More link". Do **not** publish. This needs a Studio login; if you have none, report the step as not done and leave it for Task 4. Edits here would write drafts to the production dataset, so discard them.
- [ ] **Step 7:** Commit the studio files in `site-studio`. In `site`, `git checkout -b cms-navbar` and commit `src/sanity.types.ts` and `docs/`.

### Task 2: Menu builder

**Files:**
- Create: `site/src/lib/nav.ts`, `site/tests/nav.test.mjs`, `site/tests/fixtures/navItems.mjs`
- Modify: `site/package.json` (add `"test": "node --test tests/*.test.mjs"`)

**Interfaces:**
- Produces, from `src/lib/nav.ts`. The file must have only `import type` imports, so Node can load it directly.
```ts
export type NavEntry = { key: string; label: string; href: string; external: boolean; desc: string; clamp: boolean };
export type NavAction = { label: string; href: string; external: boolean };
export type NavEmpty = { message: string; desc: string; href: string | null; external: boolean };
export type NavMenuItem =
    | ({ kind: "link"; key: string } & NavAction)
    | { kind: "dropdown"; key: string; label: string; entries: NavEntry[]; empty: NavEmpty | null; more: NavAction | null; seeAll: NavAction | null };
export type NavContext = {
    resolve: (value: LinkValue | null | undefined) => ResolvedLink | null;
    events: SiteEvent[];
    getPage: (id: string) => { href: string; children: Array<{ id: string; title: string; desc?: string; href: string }> } | null;
};
export function buildNavMenu(items: SiteNavItem[] | null | undefined, ctx: NavContext): NavMenuItem[];
```
`SiteNavItem` is `NonNullable<NonNullable<SiteInfo["nav"]>["items"]>[number]`.

Rules:
- A link needs a label and a resolvable target, otherwise it is dropped. This covers top-level links, `extraLinks` and `moreLink`.
- `entries` = filled entries, then `extraLinks` (`desc: ""`).
- `events` fill: events in the given order, skipping an empty slug; `href` `/events/<slug>`; `desc` is `openExcerpt` / `closedExcerpt` / `overExcerpt` by `status`, else `""`; `clamp: false`.
- `pages` fill: `getPage(parentPage._ref).children` in the given order; `desc` from the page; `clamp: true`.
- `empty`: only when `fill` is not `none`, the fill produced nothing, and `emptyState.message` is set.
- `seeAll`: needs `seeAllLabel`. Target is the parent page (`pages`), `/events` (`events`), or the resolved `seeAllLink` (`none`). No target means `null`.
- A dropdown with no label, or with no entries, `empty`, `more` or `seeAll`, is dropped.

- [ ] **Step 1:** Write the fixture, which is the spec's content table with the real document ids:
```js
const page = (id) => ({ isInternal: true, internalLink: { _ref: id } });
export const PARTNERS = "6deefcaa-0db7-4333-ae86-d211c83714c7";
export const ABOUT = "779e422c-ddb8-4502-a55d-2ab600fd9daf";
export const ARCHIVE = "9f231d23-377e-4e9d-bbf5-a4dc4b8253e4";
export const NOTION = "https://buildingblocs.notion.site/343104f6313d80c8a3f2da6bded7b2cf";
export default [
    { _key: "p", _type: "navLink", label: "Our Partners", ...page(PARTNERS) },
    { _key: "a", _type: "navDropdown", label: "About Us", fill: "none",
      extraLinks: [{ _key: "ar", _type: "navLink", label: "Archive", ...page(ARCHIVE) }],
      moreLink: { isInternal: false },
      seeAllLabel: "Pages in About Us", seeAllLink: page(ABOUT) },
    { _key: "e", _type: "navDropdown", label: "Events", fill: "events",
      moreLink: { label: "Past Events", ...page(ARCHIVE) },
      seeAllLabel: "Pages in Events",
      emptyState: { message: "Coming soon", description: "Join the newsletter to get notified", isInternal: false, externalLink: NOTION } },
];
```
- [ ] **Step 2:** Write the failing tests:
```js
import test from "node:test";
import assert from "node:assert/strict";
import { buildNavMenu } from "../src/lib/nav.ts";
import items, { PARTNERS, ABOUT, ARCHIVE, NOTION } from "./fixtures/navItems.mjs";

const urls = { [PARTNERS]: "/partners", [ABOUT]: "/about-us", [ARCHIVE]: "/about-us/archive" };
const resolve = (v) => {
    if (v?.isInternal) return urls[v.internalLink?._ref] ? { href: urls[v.internalLink._ref], external: false } : null;
    return v?.externalLink ? { href: v.externalLink, external: true } : null;
};
const events = [{ _id: "d", name: "December", status: "open", slug: { current: "december" }, excerpts: { openExcerpt: "Sign up", overExcerpt: "Done" } }];
const children = [{ id: ARCHIVE, title: "Archive", desc: "Old", href: "/about-us/archive" }];
const ctx = { resolve, events, getPage: (id) => (id === ABOUT ? { href: "/about-us", children } : null) };
const drop = (extra) => ({ _key: "x", _type: "navDropdown", label: "X", fill: "none", ...extra });

test("recreates today's menu", () => {
    const [partners, about, ev] = buildNavMenu(items, ctx);
    assert.deepEqual(partners, { kind: "link", key: "p", label: "Our Partners", href: "/partners", external: false });
    assert.deepEqual(about.entries.map((e) => [e.label, e.href, e.desc]), [["Archive", "/about-us/archive", ""]]);
    assert.equal(about.more, null);
    assert.deepEqual(about.seeAll, { label: "Pages in About Us", href: "/about-us", external: false });
    assert.deepEqual(ev.entries.map((e) => [e.label, e.href, e.desc, e.clamp]), [["December", "/events/december", "Sign up", false]]);
    assert.equal(ev.empty, null);
    assert.equal(ev.more.label, "Past Events");
    assert.equal(ev.seeAll.href, "/events");
});
test("no events shows the empty state", () => {
    const ev = buildNavMenu(items, { ...ctx, events: [] })[2];
    assert.deepEqual(ev.entries, []);
    assert.deepEqual(ev.empty, { message: "Coming soon", desc: "Join the newsletter to get notified", href: NOTION, external: true });
});
test("pages fill lists children and points see all at the parent", () => {
    const [d] = buildNavMenu([drop({ fill: "pages", parentPage: { _ref: ABOUT }, seeAllLabel: "All" })], ctx);
    assert.deepEqual(d.entries.map((e) => [e.label, e.desc, e.clamp]), [["Archive", "Old", true]]);
    assert.equal(d.seeAll.href, "/about-us");
});
test("deleted link targets are dropped", () => {
    assert.deepEqual(buildNavMenu([{ _key: "g", _type: "navLink", label: "Gone", isInternal: true, internalLink: { _ref: "nope" } }], ctx), []);
});
test("deleted parent page leaves only the empty state", () => {
    const [d] = buildNavMenu([drop({ fill: "pages", parentPage: { _ref: "nope" }, seeAllLabel: "All", emptyState: { message: "None" } })], ctx);
    assert.deepEqual([d.entries, d.seeAll, d.empty.message, d.empty.href], [[], null, "None", null]);
});
test("untouched optional objects add nothing, and a bare dropdown is dropped", () => {
    assert.deepEqual(buildNavMenu([drop({ moreLink: { isInternal: false }, seeAllLink: { isInternal: false } })], ctx), []);
});
test("missing items give an empty menu", () => {
    assert.deepEqual(buildNavMenu(undefined, ctx), []);
});
```
- [ ] **Step 3:** `pnpm test`. Expected: FAIL, cannot find `src/lib/nav.ts`.
- [ ] **Step 4:** Implement `buildNavMenu` to the interface and rules above.
- [ ] **Step 5:** `pnpm test && pnpm build`. Expected: 7 tests pass, build passes.
- [ ] **Step 6:** Commit: `feat: build navbar menu from CMS data`.

### Task 3: Render the navbar from data

**Files:**
- Create: `site/src/lib/menu.ts`
- Modify: `site/src/lib/pages.ts` (export `getDirectChildren`), `site/src/layout.astro`, `site/src/components/nav/component.tsx`, `dropdown.tsx`, `dropdownLink.tsx`
- Temporary, never committed: `site/.nav-check/`

**Interfaces:**
- Consumes: `buildNavMenu` and types (Task 2); `getSiteData`, `getLinkResolver`, `computePagePathsAndHierarchy`, `getDirectChildren`.
- Produces: `getNavMenu(): Promise<NavMenuItem[]>` in `lib/menu.ts`. `NavQuery` becomes `{ menu: NavMenuItem[]; siteInfo: Pick<SiteInfo, "nav"> | null; featuredLink: {href; external} | null }` (`event` is removed). `NavDropdownLink` props: `{ href, label, desc, external, clamp }`. `NavDropdown` props: `{ name, children }`.

- [ ] **Step 1: Capture today's navbar before editing anything.** Create `.nav-check/capture.mjs`:
```js
import { chromium } from "playwright";
import { writeFileSync } from "node:fs";
const out = process.argv[2];
const browser = await chromium.launch();
const dump = (loc) => loc.evaluate((root) => [...root.querySelectorAll("a, [data-slot=separator]")]
    .map((n) => [n.tagName, n.getAttribute("href"), n.getAttribute("target"), (n.getAttribute("class") ?? "").split(/\s+/).filter(Boolean).sort().join(" "), n.textContent.trim()].join(" | ")).join("\n"));
const result = [];
for (const [mode, width] of [["desktop", 1280], ["mobile", 390]]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    await page.goto("http://localhost:4399/about-us", { waitUntil: "networkidle" });
    const nav = page.locator("[data-site-nav]");
    let sheet;
    if (mode === "mobile") {
        await page.getByRole("button", { name: "Navigation Menu" }).click();
        sheet = page.getByRole("dialog");
    }
    for (const name of ["About Us", "Events"]) {
        await (sheet ?? nav).getByRole("button", { name, exact: true }).click();
        await page.waitForTimeout(500);
        if (!sheet) {
            result.push(`## ${name}`, await dump(page.locator("[data-slot=popover-content]")));
            await page.screenshot({ path: `${out}-${mode}-${name}.png` });
            await page.keyboard.press("Escape");
            await page.waitForTimeout(300);
        }
    }
    result.push(`## ${mode}`, await dump(sheet ?? nav));
    await page.screenshot({ path: `${out}-${mode}.png` });
    await page.close();
}
writeFileSync(`${out}.txt`, result.join("\n"));
await browser.close();
```
Port 4321 may be taken by the user's own `astro dev`; leave that running. Run:
```bash
pnpm build
pnpm astro preview --port 4399 --background
node .nav-check/capture.mjs .nav-check/before
pnpm astro preview stop
```
Never stop servers with `pkill`.
- [ ] **Step 2:** Write `lib/menu.ts`: gather `getSiteData()`, `getLinkResolver()` and page paths into a `NavContext` (`href` is `/${path}`, children via `getDirectChildren`) and call `buildNavMenu(siteInfo?.nav?.items, ctx)`.
- [ ] **Step 3:** In `layout.astro` pass `menu: await getNavMenu()`; pass only `banner` and `featured` inside `siteInfo.nav`.
- [ ] **Step 4:** Rewrite `Links()` in `component.tsx` to map over `data.menu`, with React keys, and delete `getExcerpt` and the event types.
  - Top-level link: the current "Our Partners" anchor classes.
  - Dropdown sections in order: (a) `empty` block then `entries`, (b) `more`, (c) `seeAll`. Put the current `<Separator className="bg-white/15 my-1 md:block hidden" />` between present sections only.
  - `empty`: the current "Coming soon" markup and classes; a `div` instead of `a` when `href` is null.
  - `more`: the current "Past Events" classes. `seeAll`: the current "Pages in Events" classes ("Pages in About Us" has the same ones in a different order, so one string serves both). Both keep `ArrowRightIcon`.
  - Every external anchor gets `target="_blank" rel="noreferrer"` and no extra icon.
- [ ] **Step 5:** Update `dropdownLink.tsx` (use `href` as given; add `line-clamp-2` to the description span only when `clamp`) and `dropdown.tsx` (remove `link`). `ArrowRightIcon` import in `dropdownLink.tsx` is unused; remove it.
- [ ] **Step 6:** `pnpm test && pnpm build`. Expected: pass. Production has no `nav.items` yet, so the built menu is empty and the build still succeeds.
- [ ] **Step 7: Compare with the fixture standing in for CMS content.** Temporarily, in `lib/menu.ts`, pass the imported `../../tests/fixtures/navItems.mjs` default instead of `siteInfo?.nav?.items` (add `// @ts-ignore` if needed). Run the Step 1 commands with `.nav-check/after` as the output, then `diff .nav-check/before.txt .nav-check/after.txt`. Expected: no output. Look at the paired screenshots too.
- [ ] **Step 8:** Still with the fixture, temporarily pass `events: []`, rebuild and preview as in Step 1; check "Coming soon" appears with a divider, then "Past Events", a divider and "Pages in Events", and opens in a new tab. Also check that clicking a mobile menu link closes the sheet and that navigation keeps the navbar working. Stop the preview.
- [ ] **Step 9:** Revert both temporary edits, `rm -rf .nav-check`, run `pnpm test && pnpm build`, and confirm `git diff` shows no fixture import.
- [ ] **Step 10:** Commit: `feat: render navbar from CMS menu`.

### Task 4: Rollout (the user's steps; do not do these without being asked)

- [ ] Merge `cms-navbar` into `master` in `site-studio` and push (deploys the Studio).
- [ ] In Studio, enter Site Information > Navigation Bar > Menu exactly as in the spec's "Content to enter in Studio" table (the fixture in Task 2 shows each field), and publish.
- [ ] Run `pnpm build && pnpm preview` on the site branch and compare with the live navbar.
- [ ] Merge and push `site`.
