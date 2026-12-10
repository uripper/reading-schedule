/** Turns book metadata into the deterministic randomness its artwork grows from. */

/** The book metadata that decides an artwork; reading progress is not part of it. */
export interface ArtworkIdentity {
    readonly title: string;
    readonly author: string;
    readonly pagesTotal: number | null;
}

/** Draws the next number in `[0, 1)`. */
export type Random = () => number;

const FNV_OFFSET_BASIS = 0x81_1c_9d_c5;
const FNV_PRIME = 0x01_00_01_93;
const MULBERRY_INCREMENT = 0x6d_2b_79_f5;
const UINT32_RANGE = 4_294_967_296;
const FIELD_SEPARATOR = "\u001F";

/** Hashes UTF-16 code units with 32-bit FNV-1a. */
export function hashText(text: string): number {
    let hash = FNV_OFFSET_BASIS;
    for (let index = 0; index < text.length; index += 1) {
        hash = Math.imul(hash ^ text.charCodeAt(index), FNV_PRIME);
    }
    return hash >>> 0;
}

function normalizedField(text: string): string {
    return text.normalize("NFKC").trim().replaceAll(/\s+/gu, " ").toLowerCase();
}

/** Identifies a book's artwork regardless of how its metadata is typed. */
export function artworkKey(identity: ArtworkIdentity): string {
    return [
        normalizedField(identity.title),
        normalizedField(identity.author),
        String(identity.pagesTotal ?? ""),
    ].join(FIELD_SEPARATOR);
}

export function artworkSeed(identity: ArtworkIdentity): number {
    return hashText(artworkKey(identity));
}

/** Creates a Mulberry32 generator. */
export function createRandom(seed: number): Random {
    let state = seed >>> 0;
    return () => {
        state = (state + MULBERRY_INCREMENT) >>> 0;
        let mixed = Math.imul(state ^ (state >>> 15), state | 1);
        mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
        return ((mixed ^ (mixed >>> 14)) >>> 0) / UINT32_RANGE;
    };
}
