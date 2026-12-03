# Visual editing (Sanity Presentation) — design

## Intent
Editors currently publish in Sanity and then wait for the static Netlify build to see the result: "it's like gambling". They should see exactly what their change looks like on the real site **before** publishing, so anything odd gets noticed and reported instead of going live. Click-to-edit is a welcome bonus; the core need is a faithful preview of unpublished drafts.

## Goals
- Sanity **Presentation** tool in the Studio: the real site beside the edit form, showing the editor's draft and refreshing as they edit.
- Overlays: clicking a piece of text on the preview jumps to that field in the Studio (via stega).
- A separate, server-rendered **preview deploy** of the same `apps/site` code that reads drafts.
- Every route works in preview: `/[...slug]` (CMS pages, incl. docs mode and all blocks), `/events`, `/events/[slug]`, `/events/[slug]/directions`, `/events/[slug]/links`. Nav and footer reflect drafts too.

## Non-goals
- Changing the public site's rendering: it stays fully static, built by Netlify as today.
- Live preview of the Notion-backed "Our Team" block's data (it's not Sanity content). It must still render in preview, but showing current Notion data is enough.
- Content releases / scheduled publishing, comments, or any new editor workflow beyond Presentation.

## Anti-goals
- Drafts or the read token reaching the public site, its HTML, or any client bundle.
- Stega markers (invisible characters) leaking into the public site, or breaking logic in preview (slug matching, `status == "open"`, enum switches, URLs, `<head>` meta tags, `class`/`href` attributes).
- The public build becoming slower or changing output in any way.

## Constraints
- Monorepo `mono/`: Astro 7 site in `apps/site` (static, Netlify, built via root `netlify.toml`); Sanity Studio v6 in `apps/studio`, deployed to sanity.studio by GitHub Actions.
- `@sanity/astro` 3.5.1 already installed; it provides `VisualEditing` (`@sanity/astro/visual-editing`) and `stega` config. Visual editing only works for server-rendered pages.
- Data is loaded through `sanityClient.fetch` in `src/lib/{site,pages,events,links}.ts`, wrapped in `cached()` which memoises forever in PROD; on a long-lived preview server that would serve stale drafts.
- Routes pass data via `getStaticPaths` props, which are not called in server output.
- Sanity project `oovnxnpf`, dataset `production`.

## Approaches considered
- **A. Presentation tool + server-rendered preview deploy (chosen).** Full live preview with click-to-edit. Most of the cost is the preview deploy, which every option except C needs anyway. Risk: stega in logic, handled below.
- B. Same preview deploy, but only an "Open preview" link. No side-by-side, no overlays, no stega risk. Saves little, since the preview deploy is the bulk of the work.
- C. A "build drafts" button that rebuilds a static preview site. No server, but each check waits minutes for a build — still guessing, just slower. Rejected.

## Design

### One codebase, two modes
A build-time switch, `SANITY_PREVIEW=true` (env var), selects preview mode. Unset → exactly today's static build.

In preview mode `astro.config.mjs` sets:
- `output: "server"` with the Netlify adapter (`@astrojs/netlify`). The adapter is added **only** when `SANITY_PREVIEW` is set: it swaps the image service, which would otherwise change the public build's output.
- An `X-Robots-Tag: noindex` header on every response (without the cookie the preview site is a full copy of the public site).
- `sanity({ ..., useCdn: false, stega: { studioUrl: "https://studio.buildingblocs.sg" } })`. Stega is enabled per request only when draft mode is on (see below), not globally.

### Draft mode (who sees drafts)
*My call:* drafts are shown only when the page is opened from Presentation, using Sanity's standard handshake (`@sanity/preview-url-secret`): Presentation calls an enable route on the preview site (e.g. `/api/draft-mode/enable`) with a short-lived secret; the route validates it with the token and sets a draft-mode cookie. Without the cookie, the preview site serves **published** content without stega, so a leaked preview URL shows nothing unpublished.

With the cookie, queries use `perspective: "drafts"`, the server-only token `SANITY_API_READ_TOKEN` (Viewer), and stega on. The token is read only on the server (no `PUBLIC_` prefix) and is never passed to islands.

### Data loading
- A small `loadQuery`-style helper (or a per-request client from `sanityClient.withConfig(...)`) chooses perspective/token/stega from draft mode. Lib loaders take it instead of importing `sanityClient` directly. Draft mode must reach loaders that run from the layout (nav, footer, link resolver), e.g. via `Astro.locals` set in middleware.
- `cached()` must not memoise across requests in preview mode (per-request at most). No module-level state may hold query results: a warm Netlify function would otherwise carry draft data from a cookie request into a no-cookie one.
- Routes: in server output, each dynamic route resolves its own props by calling its existing `getStaticPaths()` and picking the entry whose `params` match `Astro.params`; no match → 404. A shared helper keeps this to one line per route; static mode keeps using `getStaticPaths` unchanged.

### Stega safety
- Configure a stega `filter` so only human-readable prose/title fields are encoded; skip slugs, `_type`/`_key`/`_ref`, enums (`status`, `tier`, `fill`, etc.), URLs/links, dates, Notion database IDs, and anything used in comparisons or as keys.
- Where a value used in logic or attributes may still carry stega, wrap it in `stegaClean` (`@sanity/client/stega`).
- `<head>` (title, meta, OG tags) uses cleaned values.
- Turn on `onSuspiciousStega` warnings in preview so problems show up in the console during testing.

### Overlays and refresh
- `layout.astro` renders `VisualEditing` (from `@sanity/astro/visual-editing`) only when draft mode is on. Default refresh (full page reload on change) is acceptable; `ClientRouter` view transitions must not break it.

### Studio
- Add `presentationTool` to `apps/studio/sanity.config.ts`:
  - `previewUrl`: origin of the preview deploy, with `previewMode.enable` pointing at the enable route. Origin from an env var (`SANITY_STUDIO_PREVIEW_URL`, baked in at Studio build time), with `http://localhost:4321` for local dev.
  - `resolve.locations` / `mainDocuments` for `event` (`/events/<slug>`) and `page` (nested path from the parent chain; a best effort is fine, e.g. resolving a few parent levels in GROQ). `siteInfo` → "/" (shown on every page).
- Add `@sanity/presentation` if not already included in `sanity` v6 (it is part of `sanity/presentation`).

### Hosting: Studio and preview on our own domain (decided)
The draft-mode cookie is set inside Presentation's iframe. If the Studio (`buildingblocs.sanity.studio`) and the preview site are on different sites, that cookie is third-party and Safari/Brave block it, so those editors would silently see published content. **Decision (user):** put both under `buildingblocs.sg` so the cookie is same-site and works in every browser:
- `preview.buildingblocs.sg` — the preview deploy (Netlify, `SANITY_PREVIEW=true`, `SANITY_API_READ_TOKEN`, server output via the adapter).
- `studio.buildingblocs.sg` — the Studio, built with `sanity build` and served as a static SPA from Netlify (all paths rewrite to `index.html`). `SANITY_STUDIO_PREVIEW_URL=https://preview.buildingblocs.sg` is set in that site's build env.
- The cookie uses `SameSite=None; Secure; HttpOnly`. A `Lax` cookie is never sent inside a cross-site iframe; `None` works same-site in every browser (Safari included) and cross-site where third-party cookies are allowed.
- Stega `studioUrl` is `https://studio.buildingblocs.sg`.
- *My call:* the existing GitHub Action keeps deploying `buildingblocs.sanity.studio` for now so nothing breaks for editors mid-switch; add `SANITY_STUDIO_PREVIEW_URL=https://preview.buildingblocs.sg` to `deploy-studio.yml` so its Presentation points at the preview site. There it works in Chrome/Firefox only (cross-site cookie). Retiring it is a follow-up, not part of this work.

### Netlify config for three sites (one repo)
Netlify looks for `netlify.toml` in the package directory, then base directory, then repo root, and file config overrides UI build settings (verified against Netlify's monorepo docs).
- **Public site:** unchanged, root `netlify.toml`.
- **Preview site:** same root `netlify.toml`; differs only by env vars set in the Netlify UI (env vars merge from the UI).
- **Studio site:** package directory `apps/studio` (UI setting) with its own `apps/studio/netlify.toml`: `pnpm --filter studio build`, publish `apps/studio/dist`, SPA rewrite `/* → /index.html 200`. Paths are relative to the repo root. Check the first build log that this file, not the root one, was used.
- Each config gets a build `ignore` command so a site only rebuilds when its own inputs change (site: `apps/site`, `packages`, lockfile; studio: `apps/studio`, `packages`, lockfile).

One-time manual steps for the user (the builder writes them down precisely):
- Create the two Netlify sites and their env vars; add the two DNS records. Preview env: `SANITY_PREVIEW=true`, `SANITY_API_READ_TOKEN`, and the Notion token (Our Team now fetches from Notion on each request, at runtime). Studio env: `SANITY_STUDIO_PREVIEW_URL`.
- Sanity: create a Viewer token for the preview site; add `https://studio.buildingblocs.sg` (with credentials) and `https://preview.buildingblocs.sg` to the project's CORS origins.

### Local dev
`SANITY_PREVIEW=true pnpm dev:site` + `pnpm dev:studio` lets a developer use Presentation locally.

## Testing / done means
- Public build output unchanged (spot check: no stega characters, no `VisualEditing` script, same page list).
- In Presentation: editing a page title, a rich text block, an event detail, and a nav label each updates the preview without publishing; clicking them focuses the right field.
- Preview URL opened directly (no cookie) shows published content only, tested on the same warm deploy **right after** a draft-mode request (not just on a fresh one).
- Presentation shows drafts in Safari as well as Chrome (same-site cookie).
- Logging into the self-hosted Studio at `studio.buildingblocs.sg` works in Safari.
- Preview responses carry `X-Robots-Tag: noindex`.
- Every route type renders in preview, including docs mode, an event with sponsors, directions, links, and a page with the Our Team block.

## Left to the builder
- Exact stega filter list and where `stegaClean` is needed.
- Mechanism for passing draft mode to loaders (`Astro.locals` vs. parameters).
- How deep the page-location resolver goes.
