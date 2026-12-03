import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// "/june/" -> "june"
export function trimSlug(slug: string) {
  return slug.replace(/^\/+|\/+$/g, "")
}
