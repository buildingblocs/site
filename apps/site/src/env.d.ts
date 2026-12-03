/// <reference path="../.astro/types.d.ts" />
/// <reference types="astro/client" />
/// <reference types="@sanity/astro/module" />

declare namespace App {
    interface Locals {
        sanity: import("@sanity/client").SanityClient;
        draftMode: boolean;
    }
}
