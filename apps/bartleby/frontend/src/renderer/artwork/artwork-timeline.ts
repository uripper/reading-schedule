/** Schedules how one landscape gives way to the next. */

/** Opacity of each layer, except `contours`, the share of levels drawn. */
export interface ArtworkFrame {
    readonly previous: number;
    readonly bands: number;
    readonly contours: number;
    readonly hachures: number;
    readonly stipple: number;
}

export const ARTWORK_DURATION_MS = 1100;

function smoothstep(startMs: number, endMs: number, elapsedMs: number): number {
    const t = Math.min(
        1,
        Math.max(0, (elapsedMs - startMs) / (endMs - startMs)),
    );
    return t * t * (3 - 2 * t);
}

export function artworkFrame(elapsedMs: number): ArtworkFrame {
    return {
        bands: smoothstep(0, 460, elapsedMs),
        contours: smoothstep(140, 1010, elapsedMs),
        hachures: smoothstep(400, 850, elapsedMs),
        previous: 1 - smoothstep(0, 350, elapsedMs),
        stipple: smoothstep(450, 900, elapsedMs),
    };
}
