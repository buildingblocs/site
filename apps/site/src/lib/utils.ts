import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// "/june/" -> "june"
export function trimSlug(slug: string) {
  return slug.replace(/^\/+|\/+$/g, "")
}

// Runs `load` once per build and shares the result, so a query isn't repeated for every page.
// In `astro dev` it runs every time instead, otherwise CMS edits wouldn't show up until a restart.
export function cached<T>(load: () => Promise<T>): () => Promise<T> {
    if (!import.meta.env.PROD) return load;
    let result: Promise<T> | undefined;
    return () => (result ??= load());
}
