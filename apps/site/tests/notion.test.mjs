import test from "node:test";
import assert from "node:assert/strict";
import { fetchAllRows, getTeam, isFresh, photoIsReachable, photoLooksUsable } from "../src/lib/notion.ts";

const rows = (n, from = 0) => Array.from({ length: n }, (_, i) => ({ id: `r${from + i}`, properties: {} }));

function fakeClient({ dataSources = [{ id: "ds1" }], pages }) {
    const calls = { retrieve: [], query: [] };
    let i = 0;
    return {
        calls,
        databases: {
            retrieve: async (args) => {
                calls.retrieve.push(args);
                return { data_sources: dataSources };
            },
        },
        dataSources: {
            query: async (args) => {
                calls.query.push(args);
                return pages[i++];
            },
        },
    };
}

test("fetchAllRows follows every page of results", async () => {
    const client = fakeClient({
        pages: [
            { results: rows(100), has_more: true, next_cursor: "c2" },
            { results: rows(7, 100), has_more: false, next_cursor: null },
        ],
    });
    const result = await fetchAllRows(client, "db1");
    assert.equal(result.length, 107);
    assert.deepEqual(client.calls.retrieve.map((a) => a.database_id), ["db1"]);
    assert.equal(client.calls.query.length, 2);
    assert.equal(client.calls.query[1].start_cursor, "c2");
    assert.ok(client.calls.query.every((a) => a.data_source_id === "ds1"));
});

test("fetchAllRows explains a database with no data source", async () => {
    const client = fakeClient({ dataSources: [], pages: [] });
    await assert.rejects(fetchAllRows(client, "db1"), (err) => err.message.includes("no data source") && err.message.includes("db1"));
});

import sharp from "sharp";

const png = await sharp({ create: { width: 4, height: 4, channels: 3, background: "#f80" } }).png().toBuffer();
const respond = (status, type, body = png, headers = {}) => new Response(status >= 300 && status < 400 ? null : body, { status, headers: { "content-type": type, ...headers } });
// A fake fetch that answers by URL.
const fakeFetch = (routes) => async (url) => {
    const route = routes[url];
    if (!route) throw new Error(`unexpected fetch ${url}`);
    return route();
};

test("photoIsReachable accepts an image", async () => {
    assert.equal(await photoIsReachable("https://x/a.png", fakeFetch({ "https://x/a.png": () => respond(200, "image/png") })), true);
});
test("photoIsReachable rejects a page that is not an image", async () => {
    assert.equal(await photoIsReachable("https://x/a", fakeFetch({ "https://x/a": () => respond(200, "text/html", "<html>") })), false);
});
test("photoIsReachable rejects a missing file", async () => {
    assert.equal(await photoIsReachable("https://x/a.jpg", fakeFetch({ "https://x/a.jpg": () => respond(404, "image/jpeg") })), false);
});
test("photoIsReachable never throws", async () => {
    assert.equal(await photoIsReachable("https://x/a.jpg", async () => { throw new Error("boom"); }), false);
});
test("photoIsReachable rejects plain http links", async () => {
    assert.equal(await photoIsReachable("http://x/a.png", fakeFetch({ "http://x/a.png": () => respond(200, "image/png") })), false);
});
test("photoIsReachable follows https redirects", async () => {
    const f = fakeFetch({
        "https://x/me.png": () => respond(302, "text/plain", null, { location: "https://cdn.x/me.png" }),
        "https://cdn.x/me.png": () => respond(200, "image/png"),
    });
    assert.equal(await photoIsReachable("https://x/me.png", f), true);
});
test("photoIsReachable rejects a redirect to http", async () => {
    const f = fakeFetch({ "https://x/me.png": () => respond(302, "text/plain", null, { location: "http://cdn.x/me.png" }) });
    assert.equal(await photoIsReachable("https://x/me.png", f), false);
});
test("photoIsReachable rejects images the build cannot convert (iPhone HEIC)", async () => {
    assert.equal(await photoIsReachable("https://x/a.heic", fakeFetch({ "https://x/a.heic": () => respond(200, "image/heic", Buffer.from("not decodable")) })), false);
});
test("photoIsReachable rejects bytes that are not really an image", async () => {
    assert.equal(await photoIsReachable("https://x/a.jpg", fakeFetch({ "https://x/a.jpg": () => respond(200, "image/jpeg", Buffer.from("garbage")) })), false);
});

test("a cached team is reused before maxAgeMs and refetched after", () => {
    const entry = { at: 1000 };
    assert.equal(isFresh(entry, 30 * 60_000, 1000 + 29 * 60_000), true);
    assert.equal(isFresh(entry, 30 * 60_000, 1000 + 30 * 60_000), false);
    assert.equal(isFresh(entry, Infinity, 1000 + 1e12), true);
});

const member = (name, photoUrl) => ({ name, photoUrl });

test("a cached team entry reuses its photo checks", async () => {
    let loads = 0;
    const checked = [];
    const opts = {
        maxAgeMs: 1000,
        now: () => 0,
        load: async () => (loads++, [member("A", "https://x/a.jpg"), member("B", null)]),
        checkPhoto: async (url) => (checked.push(url), url.includes("a")),
    };
    const first = await getTeam("cache-db", opts);
    const second = await getTeam("cache-db", opts);
    assert.equal(loads, 1);
    assert.deepEqual(checked, ["https://x/a.jpg"]);
    assert.deepEqual(second.map((m) => m.photoOk), [true, false]);
    assert.equal(first, second);
});

test("an expired team entry checks its photos again", async () => {
    let t = 0;
    let checks = 0;
    const opts = {
        maxAgeMs: 10,
        now: () => t,
        load: async () => [member("A", "https://x/a.jpg")],
        checkPhoto: async () => (checks++, true),
    };
    await getTeam("expire-db", opts);
    t = 11;
    await getTeam("expire-db", opts);
    assert.equal(checks, 2);
});

test("a rejected load is not reused", async () => {
    let loads = 0;
    const opts = {
        maxAgeMs: 1_000_000,
        now: () => 0,
        load: async () => {
            loads++;
            if (loads === 1) throw new Error("notion down");
            return [member("A", null)];
        },
        checkPhoto: async () => false,
    };
    await assert.rejects(getTeam("reject-db", opts), /notion down/);
    const team = await getTeam("reject-db", opts);
    assert.equal(loads, 2);
    assert.equal(team.length, 1);
});

test("preview trusts https photo links without downloading them", async () => {
    assert.equal(await photoLooksUsable("https://prod-files-secure.s3.amazonaws.com/a.jpg"), true);
    assert.equal(await photoLooksUsable("http://example.com/a.jpg"), false);
    assert.equal(await photoLooksUsable("not a url"), false);
});
