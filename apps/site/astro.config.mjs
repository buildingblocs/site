import { readFile } from "node:fs/promises";
import { defineConfig, envField, fontProviders } from "astro/config";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import netlify from "@astrojs/netlify";
import sanity from "@sanity/astro";

import tailwindcss from "@tailwindcss/vite";

// The preview server (visual editing) renders on request; the public site stays static.
const PREVIEW = process.env.SANITY_PREVIEW === "true";

/** @type {URL} */
let pageOutput;

const sitemapPageOutput = {
    name: "sitemap-page-output",
    hooks: {
        "astro:build:generated": ({ dir }) => {
            pageOutput = dir;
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
            sitemapPageOutput,
            sitemap({
                async serialize(item) {
                    // Use the rendered robots meta tag so CMS edits update both outputs.
                    const path = new URL(item.url).pathname.replace(/\/$/, "");
                    const html = await readFile(new URL(`.${path}/index.html`, pageOutput), "utf8");
                    if (html.includes('<meta name="robots" content="noindex">')) return;
                    return item;
                },
            }),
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
