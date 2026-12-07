/** Caches extracted cover colors and tells visible landscapes when they arrive. */
import {
    coverColorFromPixels,
    paletteForColor,
} from "./artwork-cover-palette.ts";
import type { ArtworkPalette } from "./artwork-palettes.ts";
import { artworkKey } from "./artwork-seed.ts";
import type { ArtworkIdentity } from "./artwork-seed.ts";

const SAMPLE_SIDE = 64;
const CACHE_LIMIT = 200;
const PALETTES = new Map<string, ArtworkPalette | null>();
const LISTENERS = new Set<(key: string) => void>();

export function coverPaletteKey(
    identity: ArtworkIdentity,
    source: string,
): string {
    return `${artworkKey(identity)}|${source}`;
}

export function cachedCoverPalette(
    identity: ArtworkIdentity,
    source: string,
): ArtworkPalette | null {
    return PALETTES.get(coverPaletteKey(identity, source)) ?? null;
}

export function onCoverPalette(listener: (key: string) => void): () => void {
    LISTENERS.add(listener);
    return () => LISTENERS.delete(listener);
}

function extractPalette(image: HTMLImageElement): ArtworkPalette | null {
    try {
        const scale = Math.min(
            1,
            SAMPLE_SIDE / image.naturalWidth,
            SAMPLE_SIDE / image.naturalHeight,
        );
        if (!Number.isFinite(scale) || scale <= 0) {
            return null;
        }
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.floor(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.floor(image.naturalHeight * scale));
        const context = canvas.getContext("2d", { willReadFrequently: true });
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

/** Uses the image already loaded for display; canvas security errors recover to fallback. */
export function rememberCoverImage(
    identity: ArtworkIdentity,
    source: string,
    image: HTMLImageElement,
): void {
    const key = coverPaletteKey(identity, source);
    if (PALETTES.has(key)) {
        return;
    }
    const palette = extractPalette(image);
    PALETTES.set(key, palette);
    if (PALETTES.size > CACHE_LIMIT) {
        PALETTES.delete(PALETTES.keys().next().value ?? key);
    }
    for (const listener of LISTENERS) {
        listener(key);
    }
}
