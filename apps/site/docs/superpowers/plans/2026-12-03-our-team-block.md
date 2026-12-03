# "Our Team" Block Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An editor adds an "Our Team" block to a Sanity page, pastes a Notion database ID or link, and the built site shows a card per organiser from that database.

**Architecture:** A Sanity object block `ourTeam` stores `databaseId`. At build time the site component fetches all rows through the Notion v5 client (database → data source → paginated query), maps each row to a plain `TeamMember` with pure, tested functions, sorts them, and renders cards. Photos go through `astro:assets` `getImage`, so the build downloads them and emits local optimised copies.

**Tech Stack:** Sanity 6 (apps/studio), Astro 7 (apps/site), `@notionhq/client` ^5.34.0, Node 24 `node --test` (imports `.ts` directly, as `tests/nav.test.mjs` does).

**Spec:** `/home/ubuntu/bbcs/mono/apps/site/docs/superpowers/specs/2026-12-03-our-team-block-design.md`

## Global Constraints
- Repo `/home/ubuntu/bbcs/mono` (pnpm workspace, branch `main`). Work on a branch `our-team-block`. **Never push** (pushing deploys the Studio via the root workflow).
- Only these Notion columns are ever read: `Name`, `Photo`, `Bio`, `Departments`, `GitHub Link (for website)`, `Linkedin (for website)`, `Personal Website (for website)`, `Hide on site`. No other property is copied into `TeamMember`.
- Link values are used exactly as typed (only trimmed of whitespace). No `https://` prefixing, no splitting on `;`.
- Order: `OIC` in Departments first, then any department ending in `Lead`, then everyone else; A–Z by name (`localeCompare`) within each group.
- Missing `NOTION_TOKEN` / failed fetch throws only from the Our Team component, with a message naming `NOTION_TOKEN` and the database ID.
- One new dependency only: `@notionhq/client` ^5.34.0 in `apps/site`.
- Style: `apps/site` uses 4 spaces, double quotes, semicolons; `apps/studio` uses no semicolons, single quotes (existing block.ts mixes; follow the surrounding code).
- Commits end with both lines:
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
  `Claude-Session: https://claude.ai/code/session_015KPgSNMwRtrf6jiz3LZoLV`
- `src/lib/team.ts` and `src/lib/notion.ts` are loaded straight into Node by the tests: import each other as `./team.ts` (no `@/` alias), and use `import type` for anything type-only (like `src/lib/nav.ts`).
- Read the token as `import.meta.env?.NOTION_TOKEN ?? process.env.NOTION_TOKEN` (shell and Netlify env, not only `.env`).
- First commit on the branch: the approved spec and this plan.

## Review Focus
1. A pasted Notion link with `?v=<view id>`: the ID comes from the path, not the view. (Task 1 test)
2. An organiser's external photo link is broken / not an image: card shows `blank.webp`, build succeeds. (Task 2 test + Task 4 wiring)
3. A column has a different type than the CSV suggested (link stored as text, Departments as single select, Hide as select "Yes"): values still read. (Task 1 tests)
4. More than 100 organisers: all rows are fetched. (Task 2 test)
5. Blank rows in Notion (no Name): skipped, no empty card. (Task 1 test)

---

### Task 1: Map Notion rows to team members (pure functions)

**Files:**
- Create: `apps/site/src/lib/team.ts`
- Test: `apps/site/tests/team.test.mjs`

**Interfaces:**
- Produces:
  ```ts
  export interface TeamMember {
      id: string; name: string; photoUrl: string | null; bio: string;
      departments: string[]; lead: boolean; oic: boolean;
      github: string | null; linkedin: string | null; website: string | null;
  }
  export function parseDatabaseId(input: string): string | null; // 32 lowercase hex, no dashes
  export function toMember(page: NotionPage): TeamMember | null;  // null = hidden or no name
  export function sortMembers(members: TeamMember[]): TeamMember[]; // returns a new array
  ```
  `NotionPage` is a minimal local type `{ id: string; properties: Record<string, any> }` (no import from `@notionhq/client`, so the test runs without it).

- [ ] **Step 1: Write the failing tests** in `tests/team.test.mjs`, with small builders for Notion property shapes (`title`, `rich_text`, `url`, `multi_select`, `select`, `checkbox`, `files`):
  - `parseDatabaseId`: `"3c17b3c1494a801a952dcb029c488e8c"` → same; `"3c17b3c1-494a-801a-952d-cb029c488e8c"` → undashed; `"https://www.notion.so/team/Organisers-List-3c17b3c1494a801a952dcb029c488e8c?v=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"` → `"3c17b3c1494a801a952dcb029c488e8c"`; uppercase hex → lowercased; `"  <id>  "` → id; `"hello"` → `null`; `""` → `null`.
  - `toMember` full row: Name `"Thaluri Kaushik Reddy "` → name `"Thaluri Kaushik Reddy"`; Departments multi_select `["Dev", "HR Lead"]` → `departments` same, `lead: true`, `oic: false`; GitHub `url` `"github.com/PhyoTP"` → `"github.com/PhyoTP"` (unchanged); Personal Website rich_text `"https://a.com/; https://b.com"` → unchanged string; Bio rich_text in two segments → joined plain text.
  - Photo: `files: [{ type: "file", file: { url: "https://s3/x.jpg" } }]` → `photoUrl "https://s3/x.jpg"`; `type: "external"` → its `external.url`; `files: []` → `null`.
  - Departments as `select` `{ name: "Admin Lead" }` → `["Admin Lead"]`, `lead: true`; `"OIC, QA Lead"`-style multi_select `["OIC", "QA Lead"]` → `oic: true, lead: true`.
  - Hidden: `Hide on site` checkbox `true` → `null`; select `{ name: "Yes" }` → `null`; checkbox `false` → member.
  - Missing columns (only Name present) → bio `""`, departments `[]`, links/photo `null`, lead/oic `false`.
  - Empty Name (title `[]` or whitespace) → `null`.
  - Returned object has exactly the `TeamMember` keys (assert `Object.keys(m).sort()`), so no other column leaks.
  - `sortMembers`: input `[Zed(plain), Amy(plain), Bob(lead), Cat(oic), Ann(oic+lead)]` → names `["Ann", "Cat", "Bob", "Amy", "Zed"]`; input array not mutated.

- [ ] **Step 2: Run and see them fail**
  Run: `cd apps/site && node --test tests/team.test.mjs`
  Expected: FAIL (cannot find module `../src/lib/team.ts`).

- [ ] **Step 3: Implement `apps/site/src/lib/team.ts`**
  Column names live in one `const COLUMNS = { name: "Name", photo: "Photo", ... }`. A helper `text(prop)` returns plain text for `title` / `rich_text` (join `plain_text`), the string for `url`, `select.name` for `select`, else `""`; links use `text(...).trim() || null`. `parseDatabaseId`: if the input parses as a URL, search only `url.pathname`; take the last 32-hex run (dashes removed first in the bare-ID case).

- [ ] **Step 4: Run and see them pass**
  Run: `cd apps/site && node --test tests/team.test.mjs && pnpm test`
  Expected: all pass, `nav.test.mjs` included.

- [ ] **Step 5: Commit**
  ```bash
  git add apps/site/src/lib/team.ts apps/site/tests/team.test.mjs
  git commit -m "feat: map Notion organiser rows to team members"
  ```

### Task 2: Fetch every row and check photos

**Files:**
- Create: `apps/site/src/lib/notion.ts`
- Modify: `apps/site/package.json` (dependency)
- Test: `apps/site/tests/notion.test.mjs`

**Interfaces:**
- Consumes: `parseDatabaseId`, `toMember`, `sortMembers`, `TeamMember` from Task 1.
- Produces:
  ```ts
  // client is anything with databases.retrieve + dataSources.query (the real Client, or a test fake)
  export async function fetchAllRows(client: NotionLike, databaseId: string): Promise<NotionPage[]>;
  export async function photoIsReachable(url: string, fetchFn?: typeof fetch): Promise<boolean>;
  export function getTeam(input: string): Promise<TeamMember[]>; // memoised per database ID
  ```

- [ ] **Step 1: Add the dependency**
  Run: `pnpm --filter site add @notionhq/client@^5.34.0`
  Then confirm the API: `grep -n "dataSources\|data_sources" apps/site/node_modules/@notionhq/client/build/src/Client.d.ts | head` shows a `dataSources.query` method and `data_sources` on database responses. If it does not, stop and report (spec assumption broken).

- [ ] **Step 2: Write the failing tests** in `tests/notion.test.mjs`, importing only `fetchAllRows` and `photoIsReachable` (not `getTeam`, which needs env):
  - Fake client: `databases.retrieve({ database_id })` returns `{ data_sources: [{ id: "ds1" }] }` and records the ID; `dataSources.query({ data_source_id, start_cursor })` returns page 1 (100 rows, `has_more: true, next_cursor: "c2"`) then page 2 (7 rows, `has_more: false`). Assert 107 rows returned, `retrieve` called with the database ID, second query got `start_cursor: "c2"`, and every query used `data_source_id: "ds1"`.
  - `data_sources: []` → rejects with an error whose message includes `"no data source"` and the database ID.
  - `photoIsReachable` with a fake fetch: 200 + `content-type: image/jpeg` → `true`; 200 + `text/html` → `false`; 404 → `false`; fetch throws → `false`.

- [ ] **Step 3: Run and see them fail**
  Run: `cd apps/site && node --test tests/notion.test.mjs`
  Expected: FAIL (module not found).

- [ ] **Step 4: Implement `apps/site/src/lib/notion.ts`**
  `fetchAllRows` loops `dataSources.query` with `page_size: 100` while `has_more`. `photoIsReachable` does a GET (some hosts reject HEAD) and checks `ok` and `content-type` starting with `image/`; never throws. `getTeam(input)`: `parseDatabaseId` (throw `Our Team block: "<input>" is not a Notion database ID or link` if null); read `import.meta.env.NOTION_TOKEN`, throw `Our Team block needs NOTION_TOKEN to read Notion database <id>` if missing; `new Client({ auth })`; `fetchAllRows` → `toMember` → drop nulls → `sortMembers`. Wrap Notion errors to include the database ID and a hint to share the database with the integration. Memoise the promise in a module-level `Map` keyed by ID so two pages using the same database fetch once.

- [ ] **Step 5: Run and see them pass**
  Run: `cd apps/site && pnpm test`
  Expected: all pass.

- [ ] **Step 6: Commit**
  ```bash
  git add apps/site/src/lib/notion.ts apps/site/tests/notion.test.mjs apps/site/package.json pnpm-lock.yaml
  git commit -m "feat: fetch all organisers from a Notion database"
  ```

### Task 3: Our Team block in the Studio

**Files:**
- Modify: `apps/studio/components/block.ts` (new `blockOurTeam`, added to both `customBlock.of` and the column `content.of`)
- Regenerate: `apps/studio/schema.json`, `packages/sanity-types/sanity.types.ts`

**Interfaces:**
- Produces: Sanity object type `ourTeam` with field `databaseId: string` (required). Generated TS type name follows typegen (expected `OurTeam`).

- [ ] **Step 1: Add `blockOurTeam`** next to `blockPartners`: `name: 'ourTeam'`, `title: 'Our Team'`, field `databaseId` (title `Notion database ID or link`, `type: 'string'`, `Rule.required()` plus a custom rule that removes dashes, then rejects values without a 32-hex run (same rule as `parseDatabaseId`)). Description: `Paste the link to the original Organisers database in Notion (not a linked view). Ticking "Hide on site" in Notion hides a person.` Preview: title `Our Team`, subtitle the pasted value or `No database set`.

- [ ] **Step 2: Regenerate types**
  Run: `pnpm --filter studio typegen`
  Expected: `git diff --stat` shows `schema.json` and `packages/sanity-types/sanity.types.ts` changed, and `grep -n '"ourTeam"' packages/sanity-types/sanity.types.ts` matches.

- [ ] **Step 3: Check the Studio compiles**
  Run: `cd apps/studio && npx tsc --noEmit && pnpm build`
  Expected: no errors. (Do not use eslint; it crashes on this repo already.)

- [ ] **Step 4: Commit**
  ```bash
  git add apps/studio/components/block.ts apps/studio/schema.json packages/sanity-types/sanity.types.ts
  git commit -m "feat: add Our Team block to the Studio"
  ```

### Task 4: Render the block on the site

**Files:**
- Create: `apps/site/src/components/sanity/ourTeam.astro`
- Modify: `apps/site/src/components/team/card.astro` (take a `TeamMember` + resolved image)
- Restore: `apps/site/src/img/team/blank.webp` (from the archive repo: `git -C /home/ubuntu/bbcs/site show fbdfcd0^:src/img/team/blank.webp > apps/site/src/img/team/blank.webp`; check it is 2228 bytes)
- Modify: `apps/site/src/components/sanity/blocks.ts` (add `ourTeam: OurTeam` to `sharedBlocks`; the comment there says keep in step with block.ts)
- Modify: `apps/site/astro.config.mjs` (`image: { remotePatterns: [{ protocol: "https" }] }`)

**Interfaces:**
- Consumes: `getTeam`, `photoIsReachable` (Task 2), `TeamMember` (Task 1), `ourTeam` block shape `{ _type: "ourTeam", databaseId: string }` (Task 3).

- [ ] **Step 1: Card**
  Props `{ member: TeamMember; photo: { src: string; attributes: Record<string, any> } }` (a `getImage` result). Lead badge top-left when `member.lead`; GitHub / LinkedIn / website icons top-right with `target="_blank" rel="noopener noreferrer"` and `sr-only` labels like `"<name> on GitHub"`; round photo with `alt={member.name}`; name; bio with `line-clamp-4 break-words`; department tags. Drop the Instagram icon and the `import.meta.glob`. Replace the fixed `h-96` with `min-h-96` so tags fit.

- [ ] **Step 2: Block component** `ourTeam.astro`, props `{ node: { databaseId?: string } }`: `await getTeam(node.databaseId ?? "")`; for each member, photo = `member.photoUrl && await photoIsReachable(member.photoUrl) ? member.photoUrl : blank`, then `getImage({ src, width: 256, height: 256, fit: "cover", format: "webp" })`; render cards in a `flex flex-wrap justify-center gap-6` grid. Run photo checks in parallel (`Promise.all`).

- [ ] **Step 3: Register** in `blocks.ts` and add `image.remotePatterns` in `astro.config.mjs`.

- [ ] **Step 4: Build without a token (no page uses the block yet)**
  Run: `cd /home/ubuntu/bbcs/mono && unset NOTION_TOKEN && pnpm --filter site build`
  Expected: `astro check` 0 errors, build succeeds (proves the token rule is scoped to the block).

- [ ] **Step 5: Block present, no token → clear failure**
  Create scratch page `apps/site/src/pages/team-preview.astro` rendering `<OurTeam node={{ databaseId: "3c17b3c1494a801a952dcb029c488e8c" }} />` inside `Layout`. Run `unset NOTION_TOKEN; pnpm --filter site build`.
  Expected: build fails, output contains `NOTION_TOKEN` and the database ID.

- [ ] **Step 6: Build against real data** (needs the user's `NOTION_TOKEN` and the database shared with the integration; if unavailable, say so and skip, do not fake it)
  Using the same scratch page, run `NOTION_TOKEN=... pnpm --filter site build`, then check:
  - `grep -o 'line-clamp-4' apps/site/dist/team-preview/index.html | wc -l` = 55 (the CSV export has 55 organisers, none hidden).
  - `grep -o 'amazonaws\|notion.so' apps/site/dist/team-preview/index.html` → nothing (photos are local).
  - `grep -o '@gmail\|Discord\|students.edu' apps/site/dist/team-preview/index.html` → nothing.
  - First names in order are OICs A–Z (Aung Kaung Myat, Neo Wee Zen, Qin Zixi), then leads.
  Also call `databases.retrieve` once and confirm the real column types match one of the accepted shapes in Task 1; adjust `team.ts` + tests if not. Delete `team-preview.astro` afterwards.

- [ ] **Step 7: Commit** (scratch page deleted)
  ```bash
  git add apps/site/src/components apps/site/src/img/team/blank.webp apps/site/astro.config.mjs
  git commit -m "feat: render Our Team block from Notion"
  ```

## Rollout (user, after merge; not code)
1. Notion: create an internal integration, copy its token, share the Organisers database with it.
2. Netlify: add `NOTION_TOKEN` env var for the site.
3. Deploy the Studio (pushing `main` runs the root studio deploy workflow).
4. Sanity: create the team page, add the Our Team block, paste the database link.
5. Notion: point the deploy button at a Netlify build hook.
