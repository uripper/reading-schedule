/** Samples a cover image for its palette, in a page or in a worker. */
import {
    coverColorFromPixels,
    paletteForColor,
} from "./artwork-cover-palette.ts";
import type { ArtworkCanvas, ArtworkContext } from "./artwork-layer.ts";
import type { ArtworkPalette } from "./artwork-palettes.ts";

export interface CoverPicture {
    readonly image: CanvasImageSource;
    readonly width: number;
    readonly height: number;
}

const SAMPLE_SIDE = 64;

/** Returns null for an image without a usable color, or with private pixels. */
export function samplePalette(
    { height, image, width }: CoverPicture,
    createCanvas: () => ArtworkCanvas,
): ArtworkPalette | null {
    try {
        const scale = Math.min(1, SAMPLE_SIDE / width, SAMPLE_SIDE / height);
        if (!Number.isFinite(scale) || scale <= 0) {
            return null;
        }
        const canvas = createCanvas();
        canvas.width = Math.max(1, Math.floor(width * scale));
        canvas.height = Math.max(1, Math.floor(height * scale));
        const context = canvas.getContext("2d", {
            willReadFrequently: true,
        }) as ArtworkContext | null;
        if (context === null) {
            return null;
        }
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const color = coverColorFromPixels(
            context.getImageData(0, 0, canvas.width, canvas.height).data,
        );
        return color === null ? null : paletteForColor(color);
    } catch {
        // A cross-origin cover can display while blocking pixel access.
        return null;
    }
}
