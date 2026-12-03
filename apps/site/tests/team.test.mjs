import test from "node:test";
import assert from "node:assert/strict";
import { parseDatabaseId, toMember, sortMembers } from "../src/lib/team.ts";

const ID = "3c17b3c1494a801a952dcb029c488e8c";

// Builders for the Notion property shapes the reader has to accept.
const rt = (...parts) => parts.map((p) => ({ plain_text: p }));
const title = (...parts) => ({ type: "title", title: rt(...parts) });
const richText = (...parts) => ({ type: "rich_text", rich_text: rt(...parts) });
const url = (u) => ({ type: "url", url: u });
const multi = (...names) => ({ type: "multi_select", multi_select: names.map((name) => ({ name })) });
const select = (name) => ({ type: "select", select: name ? { name } : null });
const checkbox = (v) => ({ type: "checkbox", checkbox: v });
const files = (...f) => ({ type: "files", files: f });
const page = (properties, id = "p1") => ({ id, properties });

test("parseDatabaseId accepts a bare id", () => {
    assert.equal(parseDatabaseId(ID), ID);
});
test("parseDatabaseId removes dashes", () => {
    assert.equal(parseDatabaseId("3c17b3c1-494a-801a-952d-cb029c488e8c"), ID);
});
test("parseDatabaseId takes the id from the link path, not the ?v= view id", () => {
    const link = `https://www.notion.so/team/Organisers-List-${ID}?v=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa`;
    assert.equal(parseDatabaseId(link), ID);
});
test("parseDatabaseId is not fooled by a title ending in hex or digits", () => {
    assert.equal(parseDatabaseId(`https://www.notion.so/ws/Organiser-Database-${ID}?v=bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb`), ID);
    assert.equal(parseDatabaseId(`https://www.notion.so/ws/BBCS-2026-${ID}`), ID);
    assert.equal(parseDatabaseId(`https://www.notion.so/ws/Committee-${ID}`), ID);
});
test("parseDatabaseId reads a link pasted without https://", () => {
    assert.equal(parseDatabaseId(`notion.so/ws/Organisers-${ID}?v=bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb`), ID);
    assert.equal(parseDatabaseId(`www.notion.so/${ID}`), ID);
});
test("parseDatabaseId reads a dashed id at the end of a link", () => {
    assert.equal(parseDatabaseId("https://www.notion.so/ws/Committee-3c17b3c1-494a-801a-952d-cb029c488e8c"), ID);
});
test("parseDatabaseId lowercases and trims", () => {
    assert.equal(parseDatabaseId(`  ${ID.toUpperCase()}  `), ID);
});
test("parseDatabaseId rejects anything else", () => {
    assert.equal(parseDatabaseId("hello"), null);
    assert.equal(parseDatabaseId(""), null);
});

test("toMember reads a full row", () => {
    const m = toMember(page({
        Name: title("Thaluri Kaushik Reddy "),
        Bio: richText("Hi, ", "I code"),
        Departments: multi("Dev", "HR Lead"),
        "GitHub Link (for website)": url("github.com/PhyoTP"),
        "Linkedin (for website)": url("https://linkedin.com/in/x"),
        "Personal Website (for website)": richText("https://a.com/; https://b.com"),
        Photo: files({ type: "file", name: "a.jpg", file: { url: "https://s3/x.jpg" } }),
        "Hide on site": checkbox(false),
        Email: richText("secret@example.com"),
    }));
    assert.deepEqual(m, {
        id: "p1",
        name: "Thaluri Kaushik Reddy",
        photoUrl: "https://s3/x.jpg",
        bio: "Hi, I code",
        departments: ["Dev", "HR Lead"],
        role: "Lead",
        github: "github.com/PhyoTP",
        linkedin: "https://linkedin.com/in/x",
        website: "https://a.com/; https://b.com",
    });
});
test("toMember drops links that could run script", () => {
    const m = toMember(page({
        Name: title("A"),
        "GitHub Link (for website)": url("javascript:alert(1)"),
        "Linkedin (for website)": richText(" JavaScript:alert(1)"),
        "Personal Website (for website)": richText("data:text/html,hi"),
    }));
    assert.equal(m.github, null);
    assert.equal(m.linkedin, null);
    assert.equal(m.website, null);
});
test("toMember keeps web and scheme-less links as typed", () => {
    const m = toMember(page({
        Name: title("A"),
        "GitHub Link (for website)": url("http://github.com/x"),
        "Personal Website (for website)": richText("edmundlim.systems"),
    }));
    assert.equal(m.github, "http://github.com/x");
    assert.equal(m.website, "edmundlim.systems");
});
test("toMember never copies other columns", () => {
    const m = toMember(page({ Name: title("A"), Email: richText("x@y.z"), "Discord ID": richText("1") }));
    assert.deepEqual(Object.keys(m).sort(), ["bio", "departments", "github", "id", "linkedin", "name", "photoUrl", "role", "website"]);
});
test("toMember reads external photos and no photo", () => {
    assert.equal(toMember(page({ Name: title("A"), Photo: files({ type: "external", name: "b", external: { url: "https://e/b.png" } }) })).photoUrl, "https://e/b.png");
    assert.equal(toMember(page({ Name: title("A"), Photo: files() })).photoUrl, null);
});
test("toMember accepts Departments as a single select", () => {
    const m = toMember(page({ Name: title("A"), Departments: select("Admin Lead") }));
    assert.deepEqual(m.departments, ["Admin Lead"]);
    assert.equal(m.role, "Lead");
});
test("toMember gives the highest role: OIC over Exco over Lead", () => {
    const role = (...d) => toMember(page({ Name: title("A"), Departments: multi(...d) })).role;
    assert.equal(role("OIC", "QA Lead"), "OIC");
    assert.equal(role("Dev", "Exco", "Outreach Lead"), "Exco");
    assert.equal(role("Admin", "Exco"), "Exco");
    assert.equal(role("Media Lead"), "Lead");
    assert.equal(role("Dev", "QA"), null);
});
test("toMember skips hidden rows", () => {
    assert.equal(toMember(page({ Name: title("A"), "Hide on site": checkbox(true) })), null);
    assert.equal(toMember(page({ Name: title("A"), "Hide on site": select("Yes") })), null);
    assert.notEqual(toMember(page({ Name: title("A"), "Hide on site": select("No") })), null);
});
test("toMember leaves missing columns blank", () => {
    assert.deepEqual(toMember(page({ Name: title("A") })), {
        id: "p1", name: "A", photoUrl: null, bio: "", departments: [], role: null,
        github: null, linkedin: null, website: null,
    });
});
test("toMember skips rows without a name", () => {
    assert.equal(toMember(page({ Name: title() })), null);
    assert.equal(toMember(page({ Name: title("   ") })), null);
    assert.equal(toMember(page({})), null);
});

const m = (name, extra = {}) => ({ id: name, name, photoUrl: null, bio: "", departments: [], role: null, github: null, linkedin: null, website: null, ...extra });
test("sortMembers puts OICs, then Exco, then leads, then everyone A-Z", () => {
    const input = [m("Zed"), m("Amy"), m("Bob", { role: "Lead" }), m("Dan", { role: "Exco" }), m("Cat", { role: "OIC" }), m("Ann", { role: "OIC" }), m("Ben", { role: "Exco" })];
    const before = input.map((x) => x.name);
    assert.deepEqual(sortMembers(input).map((x) => x.name), ["Ann", "Cat", "Ben", "Dan", "Bob", "Amy", "Zed"]);
    assert.deepEqual(input.map((x) => x.name), before);
});
