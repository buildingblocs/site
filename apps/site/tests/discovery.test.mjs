import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { parse } from "node-html-parser";

const root = fileURLToPath(new URL("../", import.meta.url));
const output = await mkdtemp(join(root, ".test-dist-"));
const read = (file) => readFile(join(output, file), "utf8");
after(() => rm(output, { recursive: true, force: true }));

async function buildSite(outDir, emptyEvents = false) {
    process.env.ASTRO_TELEMETRY_DISABLED = "1";
    process.env.NODE_ENV = "production";
    process.env.SANITY_PREVIEW = "false";
    const { build } = await import("astro");
    const { fontProviders } = await import("astro/config");
    const { default: config } = await import("../astro.config.mjs");
    // Build the public site offline, with a bundled font and a fixed CMS response.
    await build({
        ...config,
        configFile: false,
        root,
        outDir,
        logLevel: "error",
        fonts: [{
            provider: fontProviders.local(),
            name: "Inter",
            cssVariable: "--font-instrument",
            options: { variants: [{ src: ["@fontsource-variable/inter/files/inter-latin-wght-normal.woff2"] }] },
        }],
        vite: {
            ...config.vite,
            define: { "import.meta.env.EMPTY_EVENTS": JSON.stringify(emptyEvents) },
            resolve: { alias: { "sanity:client": join(root, "tests/fixtures/discovery-client.mjs") } },
        },
    });
}

before(() => buildSite(output));

async function assertNoIndex(route, directory = "") {
    const html = await read(join(directory, route, "index.html"));
    const robots = parse(html).querySelector('meta[name="robots"]');
    assert.equal(robots?.getAttribute("content"), "noindex", route);
    const sitemap = await read(join(directory, "sitemap-0.xml"));
    assert.ok(!sitemap.includes(`<loc>https://buildingblocs.sg/${route}/</loc>`), route);
}

test("a C# workshop keeps the sitemap intact and empty pages stay out", async () => {
    const index = await read("sitemap-index.xml");
    assert.ok(index.includes("<loc>https://buildingblocs.sg/sitemap-0.xml</loc>"));
    const sitemap = await read("sitemap-0.xml");
    assert.ok(sitemap.includes("<loc>https://buildingblocs.sg/content/c%23-for-beginners/</loc>"));
    assert.ok(sitemap.includes("<loc>https://buildingblocs.sg/content/</loc>"));
    await assertNoIndex("empty");
});

test("llms.txt points readers to the workshop directory and both collections", async () => {
    const guide = await read("llms.txt");
    for (const path of ["/content/", "/content/december/", "/content/june/"]) {
        assert.ok(guide.includes(`](https://buildingblocs.sg${path})`), path);
    }
    assert.ok(guide.includes("](https://buildingblocs.sg/events/june/)"));
    assert.ok(!guide.includes("/events/unfinished/"));
});

test("whitespace and hidden descriptions don't make empty workshops indexable", async () => {
    await assertNoIndex("blank");
    await assertNoIndex("hidden");
});

test("an empty events directory is reachable but excluded from the sitemap", async () => {
    await buildSite(join(output, "no-events"), true);
    await assertNoIndex("events", "no-events");
});

test("directions need a usable step, either under a method or directly on a track", async () => {
    const sitemap = await read("sitemap-0.xml");
    await assertNoIndex("events/unfinished/directions");
    assert.ok(sitemap.includes("/events/june/directions/"));
    assert.ok(sitemap.includes("/events/december/directions/"));
});

test("an event needs more than a title and unfinished links or directions", async () => {
    const sitemap = await read("sitemap-0.xml");
    await assertNoIndex("events/unfinished");
    await assertNoIndex("events/unfinished/links");
    assert.ok(sitemap.includes("<loc>https://buildingblocs.sg/events/</loc>"));
    assert.ok(sitemap.includes("<loc>https://buildingblocs.sg/events/june/</loc>"));
});
