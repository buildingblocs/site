import test from "node:test";
import assert from "node:assert/strict";
import { memoizeBy } from "../src/lib/cache.ts";

test("memoizes once per key object", async () => {
    let calls = 0;
    const load = memoizeBy(async (k) => (calls++, k.id));
    const a = { id: 1 }, b = { id: 2 };
    assert.equal(await load(a), 1);
    assert.equal(await load(a), 1);
    assert.equal(await load(b), 2);
    assert.equal(calls, 2);
});
