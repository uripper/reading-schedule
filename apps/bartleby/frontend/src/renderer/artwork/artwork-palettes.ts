/** Holds the color bands for contour landscapes; palette names describe colors, not depicted objects. */

export interface ArtworkPalette {
    readonly name: "Botanical" | "Oceanic" | "Violet" | "Verdant" | "Cover";
    readonly bands: readonly [string, ...string[]];
    /** Engraves minor contours, hachures, and dots on light ground. */
    readonly ink: string;
    /** Prints major contours and dots on dark ground. */
    readonly highlight: string;
}

export const BOTANICAL: ArtworkPalette = {
    bands: [
        "#102E30",
        "#164D49",
        "#236F62",
        "#328D76",
        "#65B88E",
        "#9ED6A4",
        "#D8E9B7",
    ],
    highlight: "#EFF6DF",
    ink: "#0B2523",
    name: "Botanical",
};

const OCEANIC: ArtworkPalette = {
    bands: [
        "#192D44",
        "#24485E",
        "#32697A",
        "#418A99",
        "#70B8BD",
        "#A5D8D1",
        "#D9EEDA",
    ],
    highlight: "#EFF8EE",
    ink: "#10223A",
    name: "Oceanic",
};

const VIOLET: ArtworkPalette = {
    bands: [
        "#28283F",
        "#414063",
        "#625180",
        "#876B9F",
        "#AF8ABD",
        "#D0B3D5",
        "#F0D8E4",
    ],
    highlight: "#FBF0F5",
    ink: "#1D1C35",
    name: "Violet",
};

const VERDANT: ArtworkPalette = {
    bands: [
        "#143637",
        "#22595A",
        "#367D70",
        "#5D9A72",
        "#94BA73",
        "#C2D98C",
        "#E9EAB9",
    ],
    highlight: "#F6F6DF",
    ink: "#0D2A2B",
    name: "Verdant",
};

export const ARTWORK_PALETTES: readonly ArtworkPalette[] = [
    BOTANICAL,
    OCEANIC,
    VIOLET,
    VERDANT,
];

/** Draws on the hash's high bits, which mix better than FNV's low ones. */
const PALETTE_SHIFT = 16;

export function paletteForSeed(seed: number): ArtworkPalette {
    const index = (seed >>> PALETTE_SHIFT) % ARTWORK_PALETTES.length;
    return ARTWORK_PALETTES[index] ?? BOTANICAL;
}
