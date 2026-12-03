import { createHmac, timingSafeEqual } from "node:crypto";

export const DRAFT_COOKIE = "bbcs-draft";

/** The cookie value is an HMAC of the read token, so it can't be forged without the token. */
export function draftCookieValue(token: string): string {
    return createHmac("sha256", token).update("draft-mode").digest("hex");
}

export function isDraftCookie(value: string | undefined, token: string | undefined): boolean {
    if (!value || !token) return false;
    const a = Buffer.from(value);
    const b = Buffer.from(draftCookieValue(token));
    return a.length === b.length && timingSafeEqual(a, b);
}

/** Only same-site absolute paths are allowed as redirect targets. */
export function safeRedirectPath(path: string): string {
    return path.startsWith("/") && !path.startsWith("//") && !path.startsWith("/\\") ? path : "/";
}
