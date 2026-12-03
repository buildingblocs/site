import { sanityClient } from "sanity:client";
import { defineMiddleware } from "astro:middleware";

export const onRequest = defineMiddleware((context, next) => {
    context.locals.sanity = sanityClient;
    context.locals.draftMode = false;
    return next();
});
