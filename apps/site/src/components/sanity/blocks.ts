import ContentImg from "@/components/sanity/contentImg.astro";
import ImageCover from "@/components/sanity/imageCover.astro";
import Cta from "@/components/sanity/cta.astro";
import RichLink from "@/components/sanity/richLink.astro";
import PartnersBlock from "@/components/sanity/partnersBlock.astro";
import OurTeam from "@/components/sanity/ourTeam.astro";

// Custom blocks allowed both in page content and inside columns.
// Keep in step with apps/studio/components/block.ts.
export const sharedBlocks = {
    blockImage: ContentImg,
    imageCover: ImageCover,
    cta: Cta,
    partnersBlock: PartnersBlock,
    ourTeam: OurTeam,
};

// Marks for text blocks (links to pages or outside the site).
export const sharedMarks = {
    link: RichLink,
};
