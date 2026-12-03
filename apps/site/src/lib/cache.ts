import type { SanityClient } from "@sanity/client";

// Memoizes `load` per key object, so each client (or request) gets its own result.
export function memoizeBy<K extends object, T>(load: (key: K) => Promise<T>): (key: K) => Promise<T> {
    const results = new WeakMap<K, Promise<T>>();
    return (key) => {
        let result = results.get(key);
        if (!result) {
            result = load(key);
            results.set(key, result);
        }
        return result;
    };
}

// Runs `load` once per client during a build and shares the result, so a query isn't repeated
// for every page. In `astro dev` it runs every time instead, otherwise CMS edits wouldn't show
// up until a restart.
export function cached<T>(
    load: (client: SanityClient) => Promise<T>,
): (client: SanityClient) => Promise<T> {
    if (!import.meta.env?.PROD) return load;
    return memoizeBy(load);
}
