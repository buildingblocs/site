import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

// pages.ts imports through the "@/" alias, which Node doesn't know about.
registerHooks({
    resolve: (specifier, context, next) =>
        specifier.startsWith("@/")
            ? next(new URL(`../src/${specifier.slice(2)}.ts`, import.meta.url).href, context)
            : next(specifier, context),
});

const { computePagePathsAndHierarchy, getBreadcrumbsForPage } = await import("../src/lib/pages.ts");

const events = [{ _id: "e1", name: "June Camp", slug: { current: "/june/" } }];
const pages = [
    { _id: "a", title: "FAQ", slug: { current: "faq" }, parent: { _ref: "e1" } },
    { _id: "b", title: "Parking", slug: { current: "parking" }, parent: { _ref: "a" } },
    { _id: "c", title: "About", slug: { current: "about" } },
];
const { pagePaths, pageHierarchy } = computePagePathsAndHierarchy(pages, events);

test("a page inside an event sits under the event's URL", () => {
    assert.equal(pagePaths.get("a"), "events/june/faq");
    assert.equal(pagePaths.get("b"), "events/june/faq/parking");
});

test("other pages keep their URL", () => assert.equal(pagePaths.get("c"), "about"));

test("breadcrumbs lead back through the event and the events list", () => {
    assert.deepEqual(getBreadcrumbsForPage(pages[1], pageHierarchy, pagePaths), [
        { name: "Events", link: "/events" },
        { name: "June Camp", link: "/events/june" },
        { name: "FAQ", link: "/events/june/faq" },
        { name: "Parking", link: "" },
    ]);
});
