type PathSegment = string | number | { _key: string };

// Only display text gets stega. Anything used in logic, hrefs, keys or attributes is excluded.
const DISPLAY_KEYS =
    /^(title|name|desc|description|question|answer|label|message|text|details|excerpt|\w+Excerpt|timing|author|seeAllLabel)$/;

export function stegaFilter(props: { sourcePath: PathSegment[]; filterDefault: (p: any) => boolean }): boolean {
    const last = [...props.sourcePath].reverse().find((s): s is string => typeof s === "string");
    if (!last || !DISPLAY_KEYS.test(last)) return false;
    return props.filterDefault(props);
}
