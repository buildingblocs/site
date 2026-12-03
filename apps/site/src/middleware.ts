import { sanityClient } from "sanity:client";
import { defineMiddleware } from "astro:middleware";
import { SANITY_API_READ_TOKEN } from "astro:env/server";
import { IS_PREVIEW } from "@/lib/preview";
import { DRAFT_COOKIE, isDraftCookie } from "@/lib/draft";
import { stegaFilter } from "@/lib/stega";

export const onRequest = defineMiddleware(async (context, next) => {
    // Cookies and tokens are only touched in preview; the public build never reads them.
    if (!IS_PREVIEW) {
        context.locals.sanity = sanityClient;
        context.locals.draftMode = false;
        return next();
    }

    // A fresh client per request, so per-client memoisation never outlives the request.
    const token = SANITY_API_READ_TOKEN;
    const draft = isDraftCookie(context.cookies.get(DRAFT_COOKIE)?.value, token);
    context.locals.draftMode = draft;
    context.locals.sanity = draft
        ? sanityClient.withConfig({
              useCdn: false,
              apiVersion: "2025-02-19",
              token,
              perspective: "drafts",
              stega: { enabled: true, studioUrl: "https://studio.buildingblocs.sg", filter: stegaFilter },
          })
        : sanityClient.withConfig({ useCdn: false });

    const response = await next();
    response.headers.set("X-Robots-Tag", "noindex");
    return response;
});
