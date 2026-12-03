import test from "node:test";
import assert from "node:assert/strict";
import { draftCookieValue, isDraftCookie } from "../src/lib/draft.ts";

test("valid cookie", () => assert.ok(isDraftCookie(draftCookieValue("tok"), "tok")));
test("forged cookie", () => assert.ok(!isDraftCookie("1", "tok")));
test("other token", () => assert.ok(!isDraftCookie(draftCookieValue("a"), "b")));
test("missing", () => {
    assert.ok(!isDraftCookie(undefined, "tok"));
    assert.ok(!isDraftCookie("x", undefined));
});

import { safeRedirectPath } from "../src/lib/draft.ts";
test("safeRedirectPath", () => {
    assert.equal(safeRedirectPath("/about-us"), "/about-us");
    assert.equal(safeRedirectPath("//evil.com"), "/");
    assert.equal(safeRedirectPath("/\\evil.com"), "/");
    assert.equal(safeRedirectPath("https://evil.com"), "/");
});
