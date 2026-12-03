import test from "node:test";
import assert from "node:assert/strict";
import { findRoute } from "../src/lib/route.ts";

const paths = [
    { params: { slug: undefined }, props: "home" },
    { params: { slug: "about-us/archive" }, props: "archive" },
];
test("home matches an undefined slug", () => assert.equal(findRoute(paths, { slug: undefined }), "home"));
test("home matches an empty slug", () => assert.equal(findRoute(paths, { slug: "" }), "home"));
test("nested slug", () => assert.equal(findRoute(paths, { slug: "about-us/archive" }), "archive"));
test("unknown slug is null", () => assert.equal(findRoute(paths, { slug: "nope" }), null));
