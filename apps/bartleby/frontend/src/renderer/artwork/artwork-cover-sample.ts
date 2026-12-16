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

interface Size {
    readonly width: number;
    readonly height: number;
}

const SAMPLE_SIDE = 64;

function sampleSize({ height, width }: Size): Size | null {
    const scale = Math.min(1, SAMPLE_SIDE / width, SAMPLE_SIDE / height);
    if (!Number.isFinite(scale) || scale <= 0) {
        return null;
    }
    return {
        height: Math.max(1, Math.floor(height * scale)),
        width: Math.max(1, Math.floor(width * scale)),
    };
}

/** The sizes an image is halved through on its way down to its sample. */
export function halvedSizes(size: Size): Size[] {
    const sample = sampleSize(size);
    const sizes: Size[] = [];
    let { height, width } = size;
    while (sample !== null && width / 2 >= sample.width && width > 1) {
        height = Math.ceil(height / 2);
        width = Math.ceil(width / 2);
        sizes.push({ height, width });
    }
    return sizes;
}

/** Blends every pixel into the sample, as a page does when it shrinks an image. */
export function shrinkBitmap(bitmap: ImageBitmap): CanvasImageSource {
    let shrunk: ImageBitmap | OffscreenCanvas = bitmap;
    for (const { height, width } of halvedSizes(bitmap)) {
        const half = new OffscreenCanvas(width, height);
        half.getContext("2d", { willReadFrequently: true })?.drawImage(
            shrunk,
            0,
            0,
            width,
            height,
        );
        shrunk = half;
    }
    return shrunk;
}

/** Returns null for an image without a usable color, or with private pixels. */
export function samplePalette(
    { height, image, width }: CoverPicture,
    createCanvas: () => ArtworkCanvas,
): ArtworkPalette | null {
    try {
        const size = sampleSize({ height, width });
        if (size === null) {
            return null;
        }
        const canvas = createCanvas();
        canvas.width = size.width;
        canvas.height = size.height;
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
