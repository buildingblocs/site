import test from "node:test";
import assert from "node:assert/strict";
import { columnTracks } from "../src/lib/columns.ts";

test("no widths keeps equal columns", () => {
    assert.equal(columnTracks([undefined, null]), undefined);
});

test("set widths become fr tracks", () => {
    assert.equal(columnTracks([40, 60]), "minmax(0, 40fr) minmax(0, 60fr)");
});

test("empty columns split what is left", () => {
    assert.equal(columnTracks([50, null, undefined]), "minmax(0, 50fr) minmax(0, 25fr) minmax(0, 25fr)");
});

test("empty column still gets room when widths use it all", () => {
    assert.equal(columnTracks([60, 50, null]), "minmax(0, 60fr) minmax(0, 50fr) minmax(0, 33.33fr)");
});
