// Turns rows of the Notion organisers database into plain team members.
// No imports, so the tests can load this file straight into Node.

export interface TeamMember {
    id: string;
    name: string;
    photoUrl: string | null;
    bio: string;
    departments: string[];
    // Highest leadership role from Departments, shown as the card's badge.
    role: Role | null;
    github: string | null;
    linkedin: string | null;
    website: string | null;
}

// Leadership roles, highest first.
export const ROLES = ["OIC", "Exco", "Lead"] as const;
export type Role = (typeof ROLES)[number];

// The minimum we use of a Notion page object.
export interface NotionPage {
    id: string;
    properties: Record<string, any>;
}

// The only columns ever read. Anything else in the database (emails, Discord IDs...) stays out.
const COLUMNS = {
    name: "Name",
    photo: "Photo",
    bio: "Bio",
    departments: "Departments",
    github: "GitHub Link (for website)",
    linkedin: "Linkedin (for website)",
    website: "Personal Website (for website)",
    hide: "Hide on site",
} as const;

// 32 hex characters, with or without UUID dashes, e.g. 3c17b3c1494a801a952dcb029c488e8c.
// In a link it is the end of the last path segment ("Organisers-List-<id>"); "?v=..." is a view id.
const ID_AT_END = /(?:^|[^0-9a-f])([0-9a-f]{32}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

export function parseDatabaseId(input: string): string | null {
    const text = (input ?? "").trim();
    let segment = text;
    if (text.includes("/")) {
        try {
            const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`);
            segment = url.pathname.split("/").filter(Boolean).pop() ?? "";
        } catch {
            return null;
        }
    }
    const match = segment.match(ID_AT_END);
    return match ? match[1].replace(/-/g, "").toLowerCase() : null;
}

// Plain text of a column, whatever text-like type it is.
function text(prop: any): string {
    switch (prop?.type) {
        case "title":
        case "rich_text":
            return (prop[prop.type] ?? []).map((t: any) => t.plain_text ?? "").join("");
        case "url":
            return prop.url ?? "";
        case "select":
            return prop.select?.name ?? "";
        default:
            return "";
    }
}

// Links are used as typed, except ones with a scheme that could run script (javascript:, data:...).
function link(prop: any): string | null {
    const value = text(prop).trim();
    const scheme = value.match(/^([a-z][a-z0-9+.-]*):/i)?.[1].toLowerCase();
    if (scheme && !["http", "https", "mailto"].includes(scheme)) return null;
    return value || null;
}

function names(prop: any): string[] {
    if (prop?.type === "multi_select") return (prop.multi_select ?? []).map((o: any) => o.name);
    if (prop?.type === "select") return prop.select?.name ? [prop.select.name] : [];
    return [];
}

function hidden(prop: any): boolean {
    if (prop?.type === "checkbox") return prop.checkbox === true;
    return text(prop).trim().toLowerCase() === "yes";
}

function photo(prop: any): string | null {
    const file = prop?.type === "files" ? prop.files?.[0] : undefined;
    if (!file) return null;
    // Uploaded files have a signed URL that expires; external ones are stable.
    return (file.type === "external" ? file.external?.url : file.file?.url) ?? null;
}

// "OIC" and "Exco" are departments of their own; any department ending in "Lead" is a lead.
function roleOf(departments: string[]): Role | null {
    const d = departments.map((name) => name.trim());
    if (d.includes("OIC")) return "OIC";
    if (d.includes("Exco")) return "Exco";
    if (d.some((name) => name.endsWith("Lead"))) return "Lead";
    return null;
}

export function toMember(page: NotionPage): TeamMember | null {
    const p = page.properties ?? {};
    const name = text(p[COLUMNS.name]).trim();
    if (!name || hidden(p[COLUMNS.hide])) return null;

    const departments = names(p[COLUMNS.departments]);
    return {
        id: page.id,
        name,
        photoUrl: photo(p[COLUMNS.photo]),
        bio: text(p[COLUMNS.bio]).trim(),
        departments,
        role: roleOf(departments),
        github: link(p[COLUMNS.github]),
        linkedin: link(p[COLUMNS.linkedin]),
        website: link(p[COLUMNS.website]),
    };
}

// OICs first, then Exco, then leads, then everyone else; A-Z within each group.
export function sortMembers(members: TeamMember[]): TeamMember[] {
    const rank = (m: TeamMember) => (m.role ? ROLES.indexOf(m.role) : ROLES.length);
    return [...members].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
}
