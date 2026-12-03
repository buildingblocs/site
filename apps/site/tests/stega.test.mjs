import test from "node:test";
import assert from "node:assert/strict";
import { stegaFilter } from "../src/lib/stega.ts";

const f = (sourcePath) => stegaFilter({ sourcePath, filterDefault: () => true });

test("encodes display text", () => {
    assert.ok(f(["title"]));
    assert.ok(f(["content", 0, "children", 1, "text"]));
    assert.ok(f(["excerpts", "openExcerpt"]));
    assert.ok(f(["content", { _key: "a" }, "children", { _key: "b" }, "text"]));
});
test("skips logic fields", () => {
    for (const p of [["slug", "current"], ["status"], ["fill"], ["tier"], ["databaseId"], ["externalLink"], ["_type"], ["startDate"], ["day"]])
        assert.ok(!f(p), p.join("."));
});
test("respects the default filter", () => assert.ok(!stegaFilter({ sourcePath: ["title"], filterDefault: () => false })));
