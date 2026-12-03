// Turns rows of the Notion organisers database into plain team members.
// No imports, so the tests can load this file straight into Node.

export interface TeamMember {
    id: string;
    name: string;
    photoUrl: string | null;
    bio: string;
    departments: string[];
    lead: boolean;
    oic: boolean;
    github: string | null;
    linkedin: string | null;
    website: string | null;
}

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
export function parseDatabaseId(input: string): string | null {
    let text = (input ?? "").trim();
    try {
        // In a pasted link only the path holds the database; "?v=..." is a view id of the same length.
        text = new URL(text).pathname;
    } catch {
        // Not a link: a bare id.
    }
    const runs = text.replace(/-/g, "").match(/[0-9a-f]{32}/gi);
    return runs ? runs[runs.length - 1].toLowerCase() : null;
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

function link(prop: any): string | null {
    return text(prop).trim() || null;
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
        lead: departments.some((d) => d.trim().endsWith("Lead")),
        oic: departments.some((d) => d.trim() === "OIC"),
        github: link(p[COLUMNS.github]),
        linkedin: link(p[COLUMNS.linkedin]),
        website: link(p[COLUMNS.website]),
    };
}

// OICs first, then leads, then everyone else; A-Z within each group.
export function sortMembers(members: TeamMember[]): TeamMember[] {
    const rank = (m: TeamMember) => (m.oic ? 0 : m.lead ? 1 : 2);
    return [...members].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
}
