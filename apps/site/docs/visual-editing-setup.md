# Visual editing setup

One-time setup for Sanity Presentation (editing the site visually inside the Studio). Do these steps once, in Netlify, your DNS provider and sanity.io/manage. All code is already in the repo.

## The three Netlify sites

| Site | Domain | What it is |
| --- | --- | --- |
| Public | `buildingblocs.sg` | The normal static site. Unchanged by any of this. |
| Preview | `preview.buildingblocs.sg` | The same site code, built with `SANITY_PREVIEW=true`. It renders on each request so it can show unpublished drafts to editors. Every response sends `X-Robots-Tag: noindex`. |
| Studio | `studio.buildingblocs.sg` | The Sanity Studio, with the Presentation tool pointed at the preview site. |

The preview site never shows drafts to ordinary visitors. Drafts only appear after the Studio opens it through a secret link, which sets a cookie.

## 1. Create the Sanity Viewer token

1. Go to sanity.io/manage and open the project (`oovnxnpf`).
2. Open **API**, then **Tokens**, then **Add API token**.
3. Name it (for example `preview-viewer`), set permissions to **Viewer**, and save.
4. Copy the token now. Sanity only shows it once.

This token can read drafts, so keep it secret. Set it **only** on the preview Netlify site, as `SANITY_API_READ_TOKEN`. Never put it in a `PUBLIC_` variable, in the studio site, or in git.

## 2. Netlify: preview site

1. In Netlify, **Add new site**, **Import an existing project**, and pick this repo.
2. Set **Package directory** to `apps/site`. Leave the build command alone. The root `netlify.toml` supplies it.
3. Under **Site configuration**, **Environment variables**, add:
   - `SANITY_PREVIEW` = `true`
   - `SANITY_API_READ_TOKEN` = the Viewer token from step 1
   - `NOTION_TOKEN` = same value as the public site uses
4. Under **Domain management**, add the custom domain `preview.buildingblocs.sg`.
5. Deploy, then check the build log (see "First-deploy checks").

## 3. Netlify: studio site

1. **Add new site** from the same repo.
2. Set **Package directory** to `apps/studio`.
3. Add the environment variable `SANITY_STUDIO_PREVIEW_URL` = `https://preview.buildingblocs.sg`.
4. Add the custom domain `studio.buildingblocs.sg`.

## 4. DNS

At your DNS provider, add two CNAME records. Netlify shows the exact target for each site under **Domain management**.

- `preview` pointing to the preview site's Netlify address (`<preview-site-name>.netlify.app`)
- `studio` pointing to the studio site's Netlify address (`<studio-site-name>.netlify.app`)

Wait for Netlify to issue the HTTPS certificates. Draft mode needs HTTPS.

## 5. Sanity CORS origins

At sanity.io/manage, open the project, then **API**, then **CORS origins**, and add:

- `https://studio.buildingblocs.sg` with **Allow credentials** ticked
- `https://preview.buildingblocs.sg` (credentials not needed)

## First-deploy checks

- **Preview build log:** it should say it used the root `netlify.toml`, and the **Functions** section should show the server function deployed. If functions are missing, `SANITY_PREVIEW` was not set when the build ran.
- **Studio build log:** it should say it used `apps/studio/netlify.toml`.
- **Our Team speed:** `curl -o /dev/null -w '%{time_total}' https://preview.buildingblocs.sg/about-us/team`. Run it twice. Both runs, including the first, must be well under 10 s (Netlify's function limit); the first is usually a few seconds slower.
- **Presentation in Safari and Chrome:** open Presentation on `studio.buildingblocs.sg` in both. Drafts should show, clicking text should focus a field, and navigating via site links should keep working.
- **No-index header:**

  ```
  curl -I https://preview.buildingblocs.sg
  ```

  The response must include `X-Robots-Tag: noindex`.

## Local development

In one terminal:

```
SANITY_PREVIEW=true SANITY_API_READ_TOKEN=<your token> pnpm dev:site
```

In another:

```
pnpm dev:studio
```

Open `http://localhost:3333`, then the **Presentation** tab. Without `SANITY_STUDIO_PREVIEW_URL` set, the Studio falls back to `http://localhost:4321`. You can put the token in `apps/site/.env` instead of the command line (it is gitignored).

## The old Studio

`buildingblocs.sanity.studio` no longer gets updates: Netlify now deploys the Studio to `studio.buildingblocs.sg`, and the GitHub Action that deployed the old one has been removed. Editors should use `https://studio.buildingblocs.sg`. To take the old address down, delete its hostname at sanity.io/manage under the project's **Studios**.

## How editors use it

1. Open `studio.buildingblocs.sg` and log in.
2. Click the **Presentation** tab and pick a page. Opening an event page also opens its document; for normal pages it does not, so use the click-to-edit overlay or the document list.
3. Edit fields on the left. The page on the right reloads a few seconds after each change is saved.
4. Click text on the page to jump to the field that controls it. Images and links have no overlay.
5. Nothing goes live until you click **Publish**. Unpublished edits are only visible in Presentation.
