import { sanityClient } from "sanity:client";
import { defineMiddleware } from "astro:middleware";
import { IS_PREVIEW } from "@/lib/preview";

export const onRequest = defineMiddleware(async (context, next) => {
    // A fresh client per request, so per-client memoisation never outlives the request.
    context.locals.sanity = IS_PREVIEW ? sanityClient.withConfig({ useCdn: false }) : sanityClient;
    context.locals.draftMode = false;
    const response = await next();
    if (IS_PREVIEW) response.headers.set("X-Robots-Tag", "noindex");
    return response;
});
