// Turns the per-column widths set in Studio (percentages, some left empty) into CSS grid tracks.
// Studio's checkColumnWidths (apps/studio/components/columnPreview.ts) keeps the widths sensible;
// this still copes with bad data so a page never breaks.

type Width = number | null | undefined;

// "minmax(0, 40fr) minmax(0, 60fr)", or undefined when no column has a width (equal columns).
export function columnTracks(widths: Width[]): string | undefined {
    const set = widths.filter((width): width is number => typeof width === "number" && width > 0);
    if (!set.length) return undefined;

    const auto = widths.length - set.length;
    const left = 100 - set.reduce((sum, width) => sum + width, 0);
    // An empty column shares what is left over; if nothing is, it gets an average share.
    const share = auto ? (left > 0 ? left / auto : 100 / widths.length) : 0;

    return widths
        .map((width) => {
            const size = typeof width === "number" && width > 0 ? width : share;
            return `minmax(0, ${Math.round(size * 100) / 100}fr)`;
        })
        .join(" ");
}
