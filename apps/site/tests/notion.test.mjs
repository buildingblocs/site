import test from "node:test";
import assert from "node:assert/strict";
import { fetchAllRows, photoIsReachable } from "../src/lib/notion.ts";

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

const fakeFetch = (status, type) => async () => new Response("x", { status, headers: { "content-type": type } });

test("photoIsReachable accepts an image", async () => {
    assert.equal(await photoIsReachable("https://x/a.jpg", fakeFetch(200, "image/jpeg")), true);
});
test("photoIsReachable rejects a page that is not an image", async () => {
    assert.equal(await photoIsReachable("https://x/a", fakeFetch(200, "text/html")), false);
});
test("photoIsReachable rejects a missing file", async () => {
    assert.equal(await photoIsReachable("https://x/a.jpg", fakeFetch(404, "image/jpeg")), false);
});
test("photoIsReachable never throws", async () => {
    assert.equal(await photoIsReachable("not a url", async () => { throw new Error("boom"); }), false);
});
