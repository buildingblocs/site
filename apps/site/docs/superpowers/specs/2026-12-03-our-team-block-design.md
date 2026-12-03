# "Our Team" block (Notion-backed) — design

## Intent
Non-developers keep the organiser list in Notion (the "Organisers List" database, which other Notion databases relate to, so it stays in Notion rather than moving to Sanity). An editor makes a page in Sanity, adds an **Our Team** block, pastes the Notion database ID, and the site shows a card per organiser. A Notion button triggers a Netlify deploy when the list changes; the site does not update between builds.

## Goals
- New `ourTeam` Sanity block, usable in page content like `partnersBlock`.
- At build time, fetch every row of the given Notion database and render team cards.
- Download photos during the build (Notion file URLs expire after ~1 hour).

## Non-goals
- Live/real-time updates (deploy button covers this).
- Cleaning up link values: links are used exactly as typed in Notion; organisers fix bad ones.
- Alumni / graduated grouping: anyone who shouldn't appear gets `Hide on site` ticked.

## Anti-goals
- Never read or output personal columns (emails, Discord ID, T-shirt size, exam periods, QA columns, etc.). Many organisers are minors. Only the columns below are read.

## Approaches considered
- **A. Fixed Notion column names (chosen).** Editors only paste an ID. Column names are set in code.
- B. Column names configurable per block in Sanity: flexible, but more fields for editors, and typos silently blank cards.
- C. A plus an extra filter field: unnecessary, since `Hide on site` already exists.

## Column mapping
| Card | Notion column | Rule |
|---|---|---|
| Name | `Name` (title) | trimmed |
| Photo | `Photo` (files) | first file, downloaded at build; none → `blank.webp` |
| Bio | `Bio` | clamped to ~4 lines on the card |
| GitHub icon | `GitHub Link (for website)` | as-is |
| LinkedIn icon | `Linkedin (for website)` | as-is |
| Website icon | `Personal Website (for website)` | as-is |
| Department tags | `Departments` (multi-select) | shown as small tags |
| Lead badge | `Departments` | any department ending in "Lead" |
| Excluded | `Hide on site` (checkbox) | ticked → skipped |

Order: departments containing `OIC` first, then leads, then everyone else, A–Z by name within each group.

## Constraints
- Monorepo `mono/`: studio in `apps/studio`, site in `apps/site` (Astro, static, Netlify).
- Register the block in both `apps/studio/components/block.ts` and `apps/site/src/components/sanity/blocks.ts` (keep in step; also inside columns if `sharedBlocks` is used there).
- `NOTION_TOKEN` env var in Netlify; the database must be shared with that Notion integration.
- Reuse/adapt `src/components/team/card.astro` (drop the Instagram icon; it has no column).

## Calls made (correctable)
- Block field `databaseId` accepts either the bare ID or a pasted Notion database URL. The ID comes from the URL **path**, never the `?v=` view ID (also 32 hex). Studio validates that one is present. The field description tells editors to paste the *source* database link (linked views can't be queried via the API).
- If `NOTION_TOKEN` is missing or the Notion fetch fails, the build fails with a clear message rather than publishing an empty team page (the previous deploy stays live). This only applies when a page actually contains an Our Team block; other pages and local dev without the token are unaffected.
- Use the official `@notionhq/client`, pinned to v5 (latest 5.34.0).

## Technical notes (from review)
- **Data sources:** client v5 (Notion API 2025-09-03) queries *data sources*, not databases. The fetch is: `databases.retrieve(databaseId)` → `data_sources[0].id` → `dataSources.query(...)`.
- **Pagination:** a query returns at most 100 rows; loop on `has_more` / `start_cursor`.
- **Property types:** the column types above were inferred from a CSV export. Retrieve the schema once a token exists to confirm, and make each reader tolerant: links accept `url` or `rich_text`; `Departments` accepts `multi_select` or `select`; `Hide on site` is `checkbox` (also treat select "Yes" as hidden); `Bio` is `rich_text`.
- **Photos:** a `files` entry is either `file` (signed URL, expires in ~1 h) or `external` (stable URL); handle both. Photos go through `astro:assets` `getImage` with `image.remotePatterns` allowing https, so the build downloads each one and emits an optimised local copy in `dist/_astro` (nothing on the live site points at Notion). Each URL is checked first; a photo that can't be fetched falls back to `blank.webp` instead of failing the build.
- **Types:** add the block to the studio schema, regenerate `schema.json` and `packages/sanity-types/sanity.types.ts` (`sanity-typegen.json`), because `astro check` runs in the site build.
- **Rollout:** deploy the Studio so editors see the block; add `NOTION_TOKEN` in Netlify; share the database with the integration.

## Left to the builder
- Exact card styling beyond the sketch: Lead badge top-left, link icons top-right, round photo, name, bio, department tags.
