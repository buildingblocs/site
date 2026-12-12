import { readFile } from "node:fs/promises";
import { defineConfig, envField, fontProviders } from "astro/config";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import netlify from "@astrojs/netlify";
import sanity from "@sanity/astro";
import { parse } from "node-html-parser";

import tailwindcss from "@tailwindcss/vite";

// The preview server (visual editing) renders on request; the public site stays static.
const PREVIEW = process.env.SANITY_PREVIEW === "true";

// Run before @astrojs/sitemap. A URL like /c%23/ doesn't necessarily decode
// to the directory Astro wrote. Read the emitted files and use their canonical URLs.
const indexableUrls = new Set();
let sitemapMatches = 0;
const collectIndexablePages = {
    name: "collect-indexable-pages",
    hooks: {
        "astro:build:done": async ({ assets, logger }) => {
            indexableUrls.clear();
            sitemapMatches = 0;
            for (const file of [...assets.values()].flat()) {
                if (!file.pathname.endsWith(".html")) continue;
                const head = parse(await readFile(file, "utf8")).querySelector("head");
                if (!head || head.querySelector('meta[name="robots"][content~="noindex"]')) continue;
                const canonical = head.querySelector('link[rel="canonical"]')?.getAttribute("href");
                if (canonical) indexableUrls.add(canonical);
                else logger.warn(`${file.pathname} has no canonical link, so it is left out of the sitemap.`);
            }
        },
    },
};
// Runs after @astrojs/sitemap. If no canonical matched a sitemap URL, the sitemap shipped empty.
const checkSitemap = {
    name: "check-sitemap",
    hooks: {
        "astro:build:done": () => {
            if (indexableUrls.size > 0 && sitemapMatches === 0) {
                throw new Error("No canonical URL matched a sitemap URL; check `site`, `trailingSlash` and `build.format`.");
            }
        },
    },
};

// Adds the draft-mode enable route to the preview build only; the static build never sees it.
const draftModeRoute = {
    name: "draft-mode-route",
    hooks: {
        "astro:config:setup": ({ injectRoute }) => {
            injectRoute({ pattern: "/api/draft-mode/enable", entrypoint: "./src/preview/enable.ts", prerender: false });
        },
    },
};

// https://astro.build/config
export default defineConfig({
    site: "https://buildingblocs.sg",

    ...(PREVIEW ? { output: "server", adapter: netlify() } : {}),

    env: {
        schema: {
            SANITY_PREVIEW: envField.boolean({ context: "server", access: "public", default: false }),
            SANITY_API_READ_TOKEN: envField.string({ context: "server", access: "secret", optional: true }),
            NOTION_TOKEN: envField.string({ context: "server", access: "secret", optional: true }),
        },
    },

    fonts: [
        {
            provider: fontProviders.fontsource(),
            name: "Instrument Sans",
            cssVariable: "--font-instrument",
            weights: ["400 700"],
        },
    ],

    // Team photos come from Notion (expiring links) or wherever organisers host them;
    // the build downloads them and serves its own copies.
    image: {
        remotePatterns: [{ protocol: "https" }],
    },

    redirects: {
        "/past-years": "/about-us/archive",
    },

    integrations: [
        react(),
        ...(PREVIEW ? [] : [
            collectIndexablePages,
            sitemap({ filter: (url) => indexableUrls.has(url) && ++sitemapMatches > 0 }),
            checkSitemap,
        ]),
        sanity({
            projectId: "oovnxnpf",
            dataset: "production",
            // Set useCdn to false if you're building statically.
            useCdn: false,
            // Optional: log server-side Sanity client requests.
            // Modes: 'dev' | 'build' | 'always'
            // logClientRequests: "dev"
        }),
        ...(PREVIEW ? [draftModeRoute] : []),
    ],

    vite: {
        plugins: [tailwindcss()],
    },

    build: {
        inlineStylesheets: "always",
    },
});
