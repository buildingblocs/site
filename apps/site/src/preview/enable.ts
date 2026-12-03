import type { APIRoute } from "astro";
import { sanityClient } from "sanity:client";
import { validatePreviewUrl } from "@sanity/preview-url-secret";
import { SANITY_API_READ_TOKEN } from "astro:env/server";
import { DRAFT_COOKIE, draftCookieValue, safeRedirectPath } from "@/lib/draft";

export const prerender = false;

export const GET: APIRoute = async ({ request, cookies, redirect }) => {
    const token = SANITY_API_READ_TOKEN;
    if (!token) return new Response("Draft mode is not configured", { status: 401 });
    const client = sanityClient.withConfig({ token, apiVersion: "2025-02-19", useCdn: false });
    const { isValid, redirectTo = "/" } = await validatePreviewUrl(client, request.url);
    if (!isValid) return new Response("Invalid secret", { status: 401 });
    cookies.set(DRAFT_COOKIE, draftCookieValue(token), {
        httpOnly: true,
        secure: true,
        sameSite: "none",
        path: "/",
    });
    return redirect(safeRedirectPath(redirectTo));
};
