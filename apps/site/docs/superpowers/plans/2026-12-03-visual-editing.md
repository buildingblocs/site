# Visual Editing (Sanity Presentation) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Editors see their unpublished drafts on the real site, live, inside Sanity Studio's Presentation tool, with click-to-edit overlays. The public site stays static and unchanged.

**Architecture:** One Astro codebase, two modes. Unset `SANITY_PREVIEW` gives today's static build. `SANITY_PREVIEW=true` gives server output on Netlify. Middleware gives every request its own Sanity client on `Astro.locals.sanity`. That client reads published content, or drafts with stega when a signed draft-mode cookie is present. Presentation sets the cookie through an enable route. Loaders take the client as an argument instead of importing `sanityClient`, and in preview each dynamic route resolves its own props.

**Tech Stack:** Astro 7, `@sanity/astro` 3.5.1 (`VisualEditing`), `@sanity/client` 8 (`withConfig`, stega, `stegaClean`), `@sanity/preview-url-secret`, `@astrojs/netlify`, Sanity Studio v6 (`sanity/presentation`), `node --test`.

**Spec:** `apps/site/docs/superpowers/specs/2026-12-03-visual-editing-design.md`

## Global Constraints

- Public build (`SANITY_PREVIEW` unset) output must not change: same file list, no stega characters, no visual-editing script, no adapter.
- The Netlify adapter and `output: "server"` are added **only** when `SANITY_PREVIEW=true`.
- `SANITY_API_READ_TOKEN` is server-only. It is never `PUBLIC_`, never passed to an island, and never inlined into client JS.
- Draft cookie: `SameSite=None; Secure; HttpOnly; Path=/`. Its value is an HMAC of the token, so it can't be forged.
- No module-level state may hold query results across preview requests.
- Every preview response sends `X-Robots-Tag: noindex`.
- Stega `studioUrl`: `https://studio.buildingblocs.sg`. Preview origin: `https://preview.buildingblocs.sg`. Studio preview origin fallback for local dev: `http://localhost:4321`.
- Sanity project `oovnxnpf`, dataset `production`.
- Node 24 test runner loads `.ts` files directly, so files under test must not import `astro:*`, `sanity:*`, or use `import.meta.env`.
- If pnpm refuses a new package because of `minimumReleaseAge`, add that exact version to `minimumReleaseAgeExclude` in `pnpm-workspace.yaml`, following the existing entries.
- Commits end with the session's attribution lines.

## Review Focus

1. **Stega in logic.** A stega-encoded string used in a comparison, key, URL, `class`, or `<head>` changes behaviour in preview only. Examples: the footer's `title.toLowerCase() === "home"`, `<title>`/OG meta tags, and nav `href`s. Tests: Task 3 covers the stega filter and the `<head>` check; Task 5 adds a whole-page check that finds stega inside attributes.
2. **Draft leak on a warm function.** A no-cookie request straight after a draft request must get published content. Test: Task 2 (memo is per client); Task 5 (same-server sequence check).
3. **Forged cookie.** A request with `bbcs-draft=1`, or any value that isn't the HMAC, must get published content. Test: Task 3.
4. **Unknown or deleted slug in preview.** It must return 404, not throw a 500. Test: Task 2 (`findRoute` returns null) and the route check in Task 2.
5. **Home page in preview.** It must still resolve, even though the `[...slug]` param is `undefined`. Test: Task 2 (`findRoute` with `slug: undefined`).

---

### Task 1: Loaders take a client; static build unchanged

Thread a `SanityClient` through every loader so later tasks can swap it per request. Behaviour is identical in this task.

**Files:**
- Create: `apps/site/src/lib/cache.ts`, `apps/site/tests/cache.test.mjs`
- Modify: `apps/site/src/lib/utils.ts` (remove `cached`), `src/lib/site.ts`, `src/lib/pages.ts`, `src/lib/events.ts`, `src/lib/links.ts`, `src/lib/menu.ts`
- Modify callers: `src/layout.astro`, `src/components/footer.astro`, `src/components/sanity/{partnersBlock,cta,imageCover,richLink}.astro`, `src/pages/[...slug].astro`, `src/pages/events/index.astro`, `src/pages/events/[slug].astro`, `src/pages/events/[slug]/{directions,links}.astro`
- Create: `src/middleware.ts`; Modify: `src/env.d.ts`

**Interfaces:**
- Produces:
  - `memoizeBy<K extends object, T>(load: (key: K) => Promise<T>): (key: K) => Promise<T>` in `cache.ts`. It uses a WeakMap keyed on `key`. It has no `import.meta`.
  - `cached<T>(load: (client: SanityClient) => Promise<T>): (client: SanityClient) => Promise<T>` in `cache.ts`. It calls `load` every time in dev (`!import.meta.env.PROD`, as today). Otherwise it calls `memoizeBy(load)`. Keep `cached` and `memoizeBy` in the same file, but give `memoizeBy` no `import.meta`. Tests import only `memoizeBy`, and since `import.meta.env` is undefined under Node, read it with `import.meta.env?.PROD`.
  - Loader signatures:
    - `getSiteData(client)`
    - `fetchRawPages(client)`
    - `getEvents(client)`
    - `getEventPaths(client)`
    - `getAllSponsors(client)`
    - `getLinkResolver(client)`
    - `getNavMenu(client)`
  - `pageRoutes(client: SanityClient): Promise<Array<{ params: { slug: string | undefined }; props: PageRouteProps }>>` in `pages.ts`. It holds the body of today's `[...slug].astro` `getStaticPaths`. `PageRouteProps` = `{ pageData, breadcrumbs, childPages, docs, currentUrl }`, exported.
  - `App.Locals` gains `sanity: SanityClient` and `draftMode: boolean`. Declare them in `env.d.ts`.
  - `src/middleware.ts` sets `locals.sanity = sanityClient` and `locals.draftMode = false`. Task 2 extends this.
- Each `getStaticPaths` passes `sanityClient` (imported from `sanity:client`). Components and pages pass `Astro.locals.sanity`.

- [ ] **Step 1: Record a baseline of the public build.** Run `pnpm --filter site build && (cd apps/site/dist && find . -type f -name '*.html' | sort) > /tmp/claude-1001/s/945346650809/scratchpad/baseline-files.txt`. Expected: build succeeds and the list is non-empty. If the build fails because `NOTION_TOKEN` is missing, stop and ask the user for it.
- [ ] **Step 2: Write the failing test** `tests/cache.test.mjs`:

```js
import test from "node:test";
import assert from "node:assert/strict";
import { memoizeBy } from "../src/lib/cache.ts";

test("memoizes once per key object", async () => {
    let calls = 0;
    const load = memoizeBy(async (k) => (calls++, k.id));
    const a = { id: 1 }, b = { id: 2 };
    assert.equal(await load(a), 1);
    assert.equal(await load(a), 1);
    assert.equal(await load(b), 2);
    assert.equal(calls, 2);
});
```

- [ ] **Step 3:** Run `pnpm --filter site test`. Expected: FAIL, because the module `cache.ts` is not found.
- [ ] **Step 4:** Implement `cache.ts`, change the loader signatures, move the `getStaticPaths` body into `pageRoutes`, and update every caller listed above. Add the middleware and the `Locals` types.
- [ ] **Step 5:** Run `pnpm --filter site test`. Expected: all tests pass, including the existing nav, notion, and team tests.
- [ ] **Step 6:** Run `pnpm --filter site build`, then diff the HTML file list against the baseline. Expected: `astro check` reports 0 errors, the build succeeds, and the diff is empty.
- [ ] **Step 7:** Commit with `refactor: pass the Sanity client into loaders`.

### Task 2: Preview server mode

**Files:**
- Modify: `apps/site/astro.config.mjs`, `apps/site/package.json` (add `@astrojs/netlify`), `src/middleware.ts`, `src/lib/notion.ts`
- Create: `src/lib/preview.ts`, `src/lib/route.ts`, `tests/route.test.mjs`
- Modify the routes: `[...slug].astro`, `events/[slug].astro`, `events/[slug]/directions.astro`, `events/[slug]/links.astro`

**Interfaces:**
- Consumes: `pageRoutes(client)` and `getEventPaths(client)` from Task 1.
- Produces:
  - `astro.config.mjs` reads `const PREVIEW = process.env.SANITY_PREVIEW === "true"`.
    - When `PREVIEW` is set: `output: "server"`, `adapter: netlify()`.
    - When it isn't, the config is identical to today's.
    - It declares an `env.schema` with `SANITY_PREVIEW: envField.boolean({ context: "server", access: "public", default: false })` and `SANITY_API_READ_TOKEN: envField.string({ context: "server", access: "secret", optional: true })`.
  - `IS_PREVIEW: boolean` in `src/lib/preview.ts`, from `astro:env/server`.
  - `findRoute<P>(paths: Array<{ params: Record<string, string | undefined>; props: P }>, params: Record<string, string | undefined>): P | null` in `route.ts`. It matches when every param key is equal, treating `undefined` and `""` as the same. It is pure and imports nothing.
  - Each dynamic route does the following:

    ```astro
    const props = IS_PREVIEW ? findRoute(await pageRoutes(Astro.locals.sanity), Astro.params) : Astro.props;
    if (!props) return new Response("Not found", { status: 404 });
    ```

    Use `getEventPaths` for the event routes.
  - Middleware, when `IS_PREVIEW` is set:
    - `locals.sanity = sanityClient.withConfig({ useCdn: false })`. This creates a new client per request, so `memoizeBy` memoizes per request only.
    - It sets `X-Robots-Tag: noindex` on the response.
  - `getTeam` in `notion.ts` skips its module-level `Map` when `IS_PREVIEW` is set. Notion photo URLs expire after about an hour. `notion.ts` is under test, so take the flag as a parameter: `getTeam(input, { shared = true } = {})`. `ourTeam.astro` passes `{ shared: !IS_PREVIEW }`.

- [ ] **Step 1: Write the failing test** `tests/route.test.mjs`:

```js
import test from "node:test";
import assert from "node:assert/strict";
import { findRoute } from "../src/lib/route.ts";

const paths = [
    { params: { slug: undefined }, props: "home" },
    { params: { slug: "about-us/archive" }, props: "archive" },
];
test("home matches an undefined slug", () => assert.equal(findRoute(paths, { slug: undefined }), "home"));
test("nested slug", () => assert.equal(findRoute(paths, { slug: "about-us/archive" }), "archive"));
test("unknown slug is null", () => assert.equal(findRoute(paths, { slug: "nope" }), null));
```

- [ ] **Step 2:** Run `pnpm --filter site test`. Expected: FAIL, because `route.ts` is missing.
- [ ] **Step 3:** Implement `route.ts`, `preview.ts`, the config changes, the middleware, the route changes, and the `getTeam` option. Install `@astrojs/netlify` with `pnpm --filter site add @astrojs/netlify`.
- [ ] **Step 4:** Run `pnpm --filter site test`. Expected: PASS.
- [ ] **Step 5:** Start `SANITY_PREVIEW=true pnpm --filter site dev` and wait for it to be ready. Then run `curl -sI localhost:4321/` and `curl -s -o /dev/null -w '%{http_code}' localhost:4321/events/<a real slug>` and `.../does-not-exist`, plus one CMS page and one docs page. Expected: `X-Robots-Tag: noindex` on the first; 200 for the real event and pages; 404 for the missing one.
- [ ] **Step 6:** Run `SANITY_PREVIEW=true pnpm --filter site build`. Expected: success, with the Netlify functions output. Then run `pnpm --filter site build` and diff the HTML file list against the baseline. Expected: empty diff.
- [ ] **Step 7:** Commit with `feat: server-rendered preview mode behind SANITY_PREVIEW`.

### Task 3: Draft mode, stega and overlays

**Files:**
- Create: `src/lib/draft.ts`, `src/lib/stega.ts`, `src/preview/enable.ts`, `tests/draft.test.mjs`, `tests/stega.test.mjs`
- Modify: `astro.config.mjs` (inject the route), `src/middleware.ts`, `src/layout.astro`, `src/lib/pages.ts` (`buildFooterPageLinks`), `package.json` (add `@sanity/preview-url-secret`)

**Interfaces:**
- Produces:
  - `DRAFT_COOKIE = "bbcs-draft"`.
  - `draftCookieValue(token: string): string`, which is the HMAC-SHA256 hex digest of `"draft-mode"` keyed by `token`, using `node:crypto`.
  - `isDraftCookie(value: string | undefined, token: string | undefined): boolean`. It returns false when either argument is missing, and otherwise compares with `timingSafeEqual`. Both functions live in `draft.ts`.
  - `stegaFilter(props: { sourcePath: Array<string | number>; filterDefault: (p: any) => boolean }): boolean` in `stega.ts`. It returns `props.filterDefault(props)` only when the last string segment of `sourcePath` matches `/^(title|name|desc|description|question|answer|label|message|text|details|excerpt|\w+Excerpt|timing|author|seeAllLabel)$/`. Otherwise it returns false. Before adding a key here, grep for where it's used and keep it only if it's display text.
  - `src/preview/enable.ts` exports `GET`. It calls `validatePreviewUrl(clientWithToken, request.url)` from `@sanity/preview-url-secret`.
    - If the secret is invalid, it returns 401.
    - If it's valid, it sets `DRAFT_COOKIE` to `draftCookieValue(token)` with the Global Constraints attributes, then redirects to `redirectTo`.
    - `astro.config.mjs` injects it at `/api/draft-mode/enable` only when `PREVIEW` is set, through a small inline integration that uses `injectRoute`. The file sits outside `src/pages`, so the static build never sees it.
  - Middleware in preview: when `isDraftCookie(cookie, SANITY_API_READ_TOKEN)` is true, it uses the client below and sets `locals.draftMode = true`.

    ```js
    sanityClient.withConfig({
        useCdn: false,
        token,
        perspective: "drafts",
        stega: { enabled: true, studioUrl: "https://studio.buildingblocs.sg", filter: stegaFilter },
    })
    ```

  - `layout.astro`:
    - Renders `<VisualEditing enabled={Astro.locals.draftMode} />` from `@sanity/astro/visual-editing` at the end of `<body>`.
    - Passes `title`, `desc` and the share-image alt through `stegaClean` (from `@sanity/client/stega`) before they reach `<title>` or `<meta>`.
  - `buildFooterPageLinks` compares `stegaClean(link.title)` when checking for "home".

- [ ] **Step 1: Write the failing tests.**

```js
// tests/draft.test.mjs
import { draftCookieValue, isDraftCookie } from "../src/lib/draft.ts";
test("valid cookie", () => assert.ok(isDraftCookie(draftCookieValue("tok"), "tok")));
test("forged cookie", () => assert.ok(!isDraftCookie("1", "tok")));
test("other token", () => assert.ok(!isDraftCookie(draftCookieValue("a"), "b")));
test("missing", () => { assert.ok(!isDraftCookie(undefined, "tok")); assert.ok(!isDraftCookie("x", undefined)); });

// tests/stega.test.mjs
import { stegaFilter } from "../src/lib/stega.ts";
const f = (sourcePath) => stegaFilter({ sourcePath, filterDefault: () => true });
test("encodes display text", () => { assert.ok(f(["title"])); assert.ok(f(["content", 0, "children", 1, "text"])); assert.ok(f(["excerpts", "openExcerpt"])); });
test("skips logic fields", () => { for (const p of [["slug", "current"], ["status"], ["fill"], ["tier"], ["databaseId"], ["externalLink"], ["_type"], ["startDate"], ["day"]]) assert.ok(!f(p), p.join(".")); });
test("respects the default filter", () => assert.ok(!stegaFilter({ sourcePath: ["title"], filterDefault: () => false })));
```

- [ ] **Step 2:** Run `pnpm --filter site test`. Expected: FAIL, because the modules are missing.
- [ ] **Step 3:** Implement the files and changes above. Install `@sanity/preview-url-secret`.
- [ ] **Step 4:** Run `pnpm --filter site test`. Expected: PASS.
- [ ] **Step 5:** Run `pnpm --filter site build`. Then run `grep -rlP '[\x{200B}-\x{200D}\x{2060}\x{FEFF}]' apps/site/dist --include=*.html` and `grep -rl 'VisualEditing\|visual-editing' apps/site/dist`. Expected: no matches from either, and the HTML file list still matches the baseline.
- [ ] **Step 6:** Start the preview dev server. Run `curl -s -b 'bbcs-draft=1' localhost:4321/ | grep -cP '[\x{200B}-\x{200D}]'`. Expected: `0`, because a forged cookie gets published content without stega.
- [ ] **Step 7:** Commit with `feat: draft mode with stega and overlays in preview`.

### Task 4: Studio Presentation and hosting config

**Files:**
- Create: `apps/studio/presentation/resolve.ts`, `apps/studio/presentation/pagePath.ts`, `apps/studio/tests/pagePath.test.mjs`, `apps/studio/netlify.toml`
- Modify: `apps/studio/sanity.config.ts`, `apps/studio/package.json` (add `"test": "node --test tests/*.test.mjs"`), `.github/workflows/deploy-studio.yml`, root `netlify.toml`

**Interfaces:**
- Produces:
  - `pagePath(slugsInnermostFirst: Array<string | null | undefined>): string`. It trims slashes, drops empty parts, reverses, and joins with `/`. It returns a leading-slash path, `/` for home.
  - `resolve.ts` exports `resolve: PresentationPluginOptions["resolve"]` with:
    - `mainDocuments`: `/events/:slug` maps to `_type == "event" && slug.current in [$slug, "/" + $slug, $slug + "/", "/" + $slug + "/"]`.
    - `locations.event`: `/events/<trimmed slug>`.
    - `locations.page`: selects `slug.current` plus `parent->slug.current` through 4 levels (`p1`–`p4`), and builds the href with `pagePath`.
    - `locations.siteInfo`: `{ title: "Every page", href: "/" }`.
  - `sanity.config.ts` adds `presentationTool` from `sanity/presentation`:

    ```js
    presentationTool({
        resolve,
        previewUrl: {
            origin: process.env.SANITY_STUDIO_PREVIEW_URL || "http://localhost:4321",
            previewMode: { enable: "/api/draft-mode/enable" },
        },
    })
    ```

  - `apps/studio/netlify.toml`:

    ```toml
    [build]
      command = "pnpm --filter studio build"
      publish = "apps/studio/dist"
      ignore = "git diff --quiet $CACHED_COMMIT_REF $COMMIT_REF -- apps/studio packages pnpm-lock.yaml"
    [build.environment]
      NODE_VERSION = "24"
    [[redirects]]
      from = "/*"
      to = "/index.html"
      status = 200
    ```

  - Root `netlify.toml` gains `ignore = "git diff --quiet $CACHED_COMMIT_REF $COMMIT_REF -- apps/site packages pnpm-lock.yaml netlify.toml"`.
  - `deploy-studio.yml` passes `SANITY_STUDIO_PREVIEW_URL: https://preview.buildingblocs.sg` on the deploy step.

- [ ] **Step 1: Write the failing test** `apps/studio/tests/pagePath.test.mjs`:

```js
import { pagePath } from "../presentation/pagePath.ts";
test("nested", () => assert.equal(pagePath(["/archive/", "about-us", null]), "/about-us/archive"));
test("home", () => assert.equal(pagePath([""]), "/"));
```

- [ ] **Step 2:** Run `pnpm --filter studio test`. Expected: FAIL, because the module is missing.
- [ ] **Step 3:** Implement the files and changes above.
- [ ] **Step 4:** Run `pnpm --filter studio test && pnpm --filter studio build`. Expected: PASS, and the build succeeds.
- [ ] **Step 5:** Commit with `feat: Presentation tool in the Studio; Netlify config for studio site`.

### Task 5: End-to-end check and setup guide

**Files:**
- Create: `apps/site/docs/visual-editing-setup.md`

The guide lists the user's one-time steps, word for word:

- **Netlify preview site**
  - Same repo, Package directory `apps/site`. Check in the first build log that the root `netlify.toml` was used and the functions were deployed.
  - Env vars: `SANITY_PREVIEW=true`, `SANITY_API_READ_TOKEN`, `NOTION_TOKEN`.
  - Domain `preview.buildingblocs.sg`.
- **Netlify studio site**
  - Package directory `apps/studio`.
  - Env var: `SANITY_STUDIO_PREVIEW_URL=https://preview.buildingblocs.sg`.
  - Domain `studio.buildingblocs.sg`.
- **DNS:** two CNAME records.
- **Sanity**
  - A Viewer API token.
  - CORS origins: `https://studio.buildingblocs.sg` with credentials, and `https://preview.buildingblocs.sg`.
- **Local dev:** `SANITY_PREVIEW=true SANITY_API_READ_TOKEN=… pnpm dev:site` plus `pnpm dev:studio`, then open Presentation at `localhost:3333`.

- [ ] **Step 1:** Write the guide.
- [ ] **Step 2: Local end-to-end check.** This needs a Viewer token from the user; ask for it. Run the site and the studio locally and use Playwright on Presentation.
  - Edit a page title, a rich-text block, an event detail and a nav label, without publishing. Each must show in the preview.
  - Clicking each must focus the right field.
  - Then run `curl` with no cookie against the same server for the same page. Expected: published text and no stega characters.
  - Then run a whole-page check in draft mode: `document.querySelectorAll('*')` attributes (`href`, `class`, `content`) must contain no stega characters.
  - Render a page with each route type: docs mode, an event with sponsors, directions, links, and Our Team.
  - Navigate to a second page inside the Presentation iframe using the site's own links (`ClientRouter`), then edit a field. The preview must still refresh, and Presentation's URL bar must follow the navigation.
- [ ] **Step 3:** Commit with `docs: visual editing setup guide`.
- [ ] **Step 4: After the user deploys.** On the real domains, Presentation must show drafts in Safari, and logging into `studio.buildingblocs.sg` must work in Safari. Ask the user to confirm both.
