import test from "node:test";
import assert from "node:assert/strict";
import { buildNavMenu } from "../src/lib/nav.ts";
import items, { PARTNERS, ABOUT, ARCHIVE, NOTION } from "./fixtures/navItems.mjs";

const urls = { [PARTNERS]: "/partners", [ABOUT]: "/about-us", [ARCHIVE]: "/about-us/archive" };
const resolve = (v) => {
    if (v?.isInternal) return urls[v.internalLink?._ref] ? { href: urls[v.internalLink._ref], external: false } : null;
    return v?.externalLink ? { href: v.externalLink, external: true } : null;
};
const events = [{ _id: "d", name: "December", status: "open", slug: { current: "december" }, excerpts: { openExcerpt: "Sign up", overExcerpt: "Done" } }];
const children = [{ id: ARCHIVE, title: "Archive", desc: "Old", href: "/about-us/archive" }];
const ctx = { resolve, events, getPage: (id) => (id === ABOUT ? { href: "/about-us", children } : null) };
const drop = (extra) => ({ _key: "x", _type: "navDropdown", label: "X", fill: "none", ...extra });

test("recreates today's menu", () => {
    const [partners, about, ev] = buildNavMenu(items, ctx);
    assert.deepEqual(partners, { kind: "link", key: "p", label: "Our Partners", href: "/partners", external: false });
    assert.deepEqual(about.entries.map((e) => [e.label, e.href, e.desc]), [["Archive", "/about-us/archive", ""]]);
    assert.equal(about.more, null);
    assert.deepEqual(about.seeAll, { label: "Pages in About Us", href: "/about-us", external: false });
    assert.deepEqual(ev.entries.map((e) => [e.label, e.href, e.desc, e.clamp]), [["December", "/events/december", "Sign up", false]]);
    assert.equal(ev.empty, null);
    assert.equal(ev.more.label, "Past Events");
    assert.equal(ev.seeAll.href, "/events");
});
test("no events shows the empty state", () => {
    const ev = buildNavMenu(items, { ...ctx, events: [] })[2];
    assert.deepEqual(ev.entries, []);
    assert.deepEqual(ev.empty, { message: "Coming soon", desc: "Join the newsletter to get notified", href: NOTION, external: true });
});
test("pages fill lists children and points see all at the parent", () => {
    const [d] = buildNavMenu([drop({ fill: "pages", parentPage: { _ref: ABOUT }, seeAllLabel: "All" })], ctx);
    assert.deepEqual(d.entries.map((e) => [e.label, e.desc, e.clamp]), [["Archive", "Old", true]]);
    assert.equal(d.seeAll.href, "/about-us");
});
test("deleted link targets are dropped", () => {
    assert.deepEqual(buildNavMenu([{ _key: "g", _type: "navLink", label: "Gone", isInternal: true, internalLink: { _ref: "nope" } }], ctx), []);
});
test("deleted parent page leaves only the empty state", () => {
    const [d] = buildNavMenu([drop({ fill: "pages", parentPage: { _ref: "nope" }, seeAllLabel: "All", emptyState: { message: "None" } })], ctx);
    assert.deepEqual([d.entries, d.seeAll, d.empty.message, d.empty.href], [[], null, "None", null]);
});
test("untouched optional objects add nothing, and a bare dropdown is dropped", () => {
    assert.deepEqual(buildNavMenu([drop({ moreLink: { isInternal: false }, seeAllLink: { isInternal: false } })], ctx), []);
});
test("missing items give an empty menu", () => {
    assert.deepEqual(buildNavMenu(undefined, ctx), []);
});
