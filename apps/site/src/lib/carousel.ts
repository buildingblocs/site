import EmblaCarousel, { type EmblaCarouselType } from "embla-carousel";
import Autoplay from "embla-carousel-autoplay";

// Sets up every [data-carousel] on the page. Inside one, [data-carousel-viewport]
// (default: the element itself), [data-carousel-prev] and [data-carousel-next]
// are optional. Importing this module more than once registers it only once.
let carousels: EmblaCarouselType[] = [];

function init() {
    carousels = Array.from(
        document.querySelectorAll<HTMLElement>("[data-carousel]"),
        (root) => {
            const viewport =
                root.querySelector<HTMLElement>("[data-carousel-viewport]") ?? root;
            const autoplay = Autoplay();
            const embla = EmblaCarousel(viewport, { loop: false }, [autoplay]);

            root.querySelector("[data-carousel-prev]")?.addEventListener("click", () => {
                embla.scrollPrev();
                autoplay.stop();
            });
            root.querySelector("[data-carousel-next]")?.addEventListener("click", () => {
                embla.scrollNext();
                autoplay.stop();
            });

            return embla;
        },
    );
}

// ClientRouter fires astro:page-load on every load. Without it (draft mode), initialise directly.
document.addEventListener("astro:page-load", init);
if (!document.querySelector('meta[name="astro-view-transitions-enabled"]')) init();

// stop timers and observers before the old page is swapped out
document.addEventListener("astro:before-swap", () => {
    carousels.forEach((embla) => embla.destroy());
    carousels = [];
});
