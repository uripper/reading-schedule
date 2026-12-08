/** Caches extracted cover colors and tells visible landscapes when they arrive. */
import { RecentCache } from "./artwork-cache.ts";
import { samplePalette } from "./artwork-cover-sample.ts";
import type { ArtworkPalette } from "./artwork-palettes.ts";
import { artworkKey } from "./artwork-seed.ts";
import type { ArtworkIdentity } from "./artwork-seed.ts";

interface CoverColors {
    readonly palette: ArtworkPalette | null;
    readonly bytes: number;
}

/** A source can be a whole image written out as a URL, so keys are counted too. */
const CACHED_BYTES = 4 * 1024 * 1024;
const BYTES_PER_CHARACTER = 2;
const PALETTE_BYTES = 512;

const COLORS = new RecentCache<CoverColors>(CACHED_BYTES, ({ bytes }) => bytes);
const LISTENERS = new Set<(key: string) => void>();

export function coverPaletteKey(
    identity: ArtworkIdentity,
    source: string,
): string {
    return `${artworkKey(identity)}|${source}`;
}

/** Whether a cover's colors have been looked for, found or not. */
export function isCoverRead(
    identity: ArtworkIdentity,
    source: string,
): boolean {
    return COLORS.get(coverPaletteKey(identity, source)) !== undefined;
}

export function cachedCoverPalette(
    identity: ArtworkIdentity,
    source: string,
): ArtworkPalette | null {
    return COLORS.get(coverPaletteKey(identity, source))?.palette ?? null;
}

export function onCoverPalette(listener: (key: string) => void): () => void {
    LISTENERS.add(listener);
    return () => LISTENERS.delete(listener);
}

/** Remembers a cover's palette, or that it has none. */
export function rememberCoverPalette(
    key: string,
    palette: ArtworkPalette | null,
): void {
    const bytes = key.length * BYTES_PER_CHARACTER + PALETTE_BYTES;
    COLORS.put(key, { bytes, palette });
    for (const listener of LISTENERS) {
        listener(key);
    }
}

/** Reads a loaded image on the page; canvas security errors recover to fallback. */
export function rememberCoverImage(
    identity: ArtworkIdentity,
    source: string,
    image: HTMLImageElement,
): void {
    if (!isCoverRead(identity, source)) {
        const { naturalHeight: height, naturalWidth: width } = image;
        rememberCoverPalette(
            coverPaletteKey(identity, source),
            samplePalette({ height, image, width }, () =>
                document.createElement("canvas"),
            ),
        );
    }
}
