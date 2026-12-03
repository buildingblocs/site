// Finds the props for a request among the paths getStaticPaths would have produced.
// undefined and "" are the same param (the home page has no slug).
type Params = Record<string, string | undefined>;

export function findRoute<P>(paths: Array<{ params: Params; props: P }>, params: Params): P | null {
    const norm = (v: string | undefined) => v ?? "";
    const match = paths.find((p) => {
        const keys = new Set([...Object.keys(p.params), ...Object.keys(params)]);
        return [...keys].every((k) => norm(p.params[k]) === norm(params[k]));
    });
    return match ? match.props : null;
}
