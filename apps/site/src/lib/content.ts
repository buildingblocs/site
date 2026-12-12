import { stegaClean } from "@sanity/client/stega";
import type { Page } from "@bbcs/sanity-types";
import type { Day, Step } from "@/components/eventpage/UniversalDirections";

export function hasText(value?: string): boolean {
    return !!value && stegaClean(value).trim().length > 0;
}

// An empty paragraph left in the editor isn't content. Images and other
// non-text blocks can stand on their own, including inside a column.
export function hasPortableContent(content: Page["content"]): boolean {
    return content?.some((block) => {
        switch (block._type) {
            case "block":
                return block.children?.some((span) => hasText(span.text));
            case "columnLayout":
                return block.columns?.some((column) => hasPortableContent(column.content));
            case "blockImage":
                return !!block.asset;
            default:
                return true;
        }
    }) ?? false;
}

export function hasDirectionSteps(days?: Day[]): boolean {
    const usable = (step: Step) => hasText(step.step) || !!step.image?.asset || hasText(step.hyperlink);
    // UniversalDirections uses the older track-level steps only when there are no methods.
    return days?.some((day) =>
        day.tracks?.some((track) => {
            if (track.methods?.length) {
                return track.methods.some((method) => method.steps?.some(usable));
            }
            return track.steps?.some(usable);
        })
    ) ?? false;
}
