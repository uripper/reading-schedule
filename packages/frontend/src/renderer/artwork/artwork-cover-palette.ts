/** Selects a cover's distinctive hue and prints terrain colors in that hue. */
import { hex } from "./artwork-color-space.ts";
import type { ArtworkPalette } from "./artwork-palettes.ts";
import { artworkSeed } from "./artwork-seed.ts";
import type { ArtworkIdentity } from "./artwork-seed.ts";

export interface ArtworkColor {
    readonly hue: number;
    readonly chroma: number;
}

/** Tuned values are kept together for subsequent color experiments. */
export const COVER_COLOR = {
    bins: 24,
    neighborWeight: 0.5,
    minimumCoverage: 0.005,
    dominantCoverage: 0.5,
    dominantPenalty: 0.04,
    mutedPenalty: 0.45,
    mutedChroma: 0.12,
    minimumLightness: 0.16,
    maximumLightness: 0.96,
    minimumChroma: 0.025,
    fallbackChroma: 0.09,
    lowPaletteChroma: 0.07,
    highPaletteChroma: 0.16,
    scoreChromaPower: 0.65,
    scoreCoherencePower: 3,
    scoreCoherenceBase: 0.25,
    scoreCoherenceWeight: 0.75,
} as const;

const RGB555_SIZE = 32_768;
const HUE_DEGREES = 360;
const RGB555_CHANNEL = 31;
const TWO_PI = Math.PI * 2;
const BAND_LIGHTNESS = [0.22, 0.32, 0.43, 0.54, 0.66, 0.78, 0.9];
const BAND_CHROMA = [0.52, 0.72, 0.95, 1, 0.93, 0.72, 0.42];

interface Oklch {
    readonly lightness: number;
    readonly chroma: number;
    readonly hue: number;
}

interface Histogram {
    readonly counts: Float32Array;
    readonly chromas: Float32Array;
    readonly sine: Float32Array;
    readonly cosine: Float32Array;
}

let lookup: {
    lightness: Float32Array;
    chroma: Float32Array;
    hue: Float32Array;
} | null = null;

function linear(channel: number): number {
    return channel <= 0.04045
        ? channel / 12.92
        : ((channel + 0.055) / 1.055) ** 2.4;
}

function oklch(red: number, green: number, blue: number): Oklch {
    const r = linear(red);
    const g = linear(green);
    const b = linear(blue);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const lightness = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
    const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
    const yellow = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    return {
        chroma: Math.hypot(a, yellow),
        hue:
            ((Math.atan2(yellow, a) * HUE_DEGREES) / TWO_PI + HUE_DEGREES) %
            HUE_DEGREES,
        lightness,
    };
}

function colorLookup(): NonNullable<typeof lookup> {
    if (lookup !== null) {
        return lookup;
    }
    const lightness = new Float32Array(RGB555_SIZE);
    const chroma = new Float32Array(RGB555_SIZE);
    const hue = new Float32Array(RGB555_SIZE);
    for (let index = 0; index < RGB555_SIZE; index += 1) {
        const color = oklch(
            ((index >>> 10) & RGB555_CHANNEL) / RGB555_CHANNEL,
            ((index >>> 5) & RGB555_CHANNEL) / RGB555_CHANNEL,
            (index & RGB555_CHANNEL) / RGB555_CHANNEL,
        );
        lightness[index] = color.lightness;
        chroma[index] = color.chroma;
        hue[index] = color.hue;
    }
    lookup = { chroma, hue, lightness };
    return lookup;
}

function at(values: Float32Array, index: number): number {
    return values[index] ?? 0;
}

function add(values: Float32Array, index: number, value: number): void {
    values[index] = at(values, index) + value;
}

function qualifies(lightness: number, chroma: number): boolean {
    return (
        lightness >= COVER_COLOR.minimumLightness &&
        lightness <= COVER_COLOR.maximumLightness &&
        chroma >= COVER_COLOR.minimumChroma
    );
}

function histogram(pixels: Uint8ClampedArray): Histogram {
    const colors = colorLookup();
    const counts = new Float32Array(COVER_COLOR.bins);
    const chromas = new Float32Array(COVER_COLOR.bins);
    const sine = new Float32Array(COVER_COLOR.bins);
    const cosine = new Float32Array(COVER_COLOR.bins);
    const pixelCount = Math.min(pixels.length / 4, 64 * 64);
    for (let pixel = 0; pixel < pixelCount; pixel += 1) {
        const offset = pixel * 4;
        if ((pixels[offset + 3] ?? 0) < 128) {
            continue;
        }
        const index =
            (((pixels[offset] ?? 0) >>> 3) << 10) |
            (((pixels[offset + 1] ?? 0) >>> 3) << 5) |
            ((pixels[offset + 2] ?? 0) >>> 3);
        const lightness = at(colors.lightness, index);
        const chroma = at(colors.chroma, index);
        if (!qualifies(lightness, chroma)) {
            continue;
        }
        const hue = at(colors.hue, index);
        const bin = Math.floor(hue / (HUE_DEGREES / COVER_COLOR.bins));
        const angle = (hue * TWO_PI) / HUE_DEGREES;
        add(counts, bin, 1);
        add(chromas, bin, chroma);
        add(sine, bin, Math.sin(angle) * chroma);
        add(cosine, bin, Math.cos(angle) * chroma);
    }
    return { chromas, cosine, counts, sine };
}

function dominantBin(counts: Float32Array): number {
    let dominant = 0;
    for (let bin = 1; bin < COVER_COLOR.bins; bin += 1) {
        if (at(counts, bin) > at(counts, dominant)) {
            dominant = bin;
        }
    }
    return dominant;
}

function smooth(values: Float32Array, bin: number): number {
    const previous = (bin + COVER_COLOR.bins - 1) % COVER_COLOR.bins;
    const next = (bin + 1) % COVER_COLOR.bins;
    return (
        at(values, bin) +
        COVER_COLOR.neighborWeight * (at(values, previous) + at(values, next))
    );
}

/** Scores visual salience before the dominant and muted-hue penalties. */
export function scoreHueCandidate(candidate: {
    readonly coverage: number;
    readonly chroma: number;
    readonly coherence: number;
}): number {
    return (
        Math.sqrt(candidate.coverage) *
        candidate.chroma ** COVER_COLOR.scoreChromaPower *
        (COVER_COLOR.scoreCoherenceBase +
            COVER_COLOR.scoreCoherenceWeight *
                candidate.coherence ** COVER_COLOR.scoreCoherencePower)
    );
}

function candidateScore(
    bin: number,
    sample: {
        readonly coverage: number;
        readonly chroma: number;
        readonly coherence: number;
    },
    image: {
        readonly dominant: number;
        readonly pixelCount: number;
        readonly counts: Float32Array;
    },
): number {
    let score = scoreHueCandidate({
        chroma: sample.chroma,
        coherence: sample.coherence,
        coverage: sample.coverage / image.pixelCount,
    });
    const distance = Math.min(
        Math.abs(bin - image.dominant),
        COVER_COLOR.bins - Math.abs(bin - image.dominant),
    );
    if (
        at(image.counts, image.dominant) >
            image.pixelCount * COVER_COLOR.dominantCoverage &&
        distance <= 2
    ) {
        score *= COVER_COLOR.dominantPenalty;
    }
    if (bin >= 2 && bin <= 7 && sample.chroma < COVER_COLOR.mutedChroma) {
        score *= COVER_COLOR.mutedPenalty;
    }
    return score;
}

function representativeColor(
    chroma: number,
    sine: number,
    cosine: number,
): ArtworkColor {
    return {
        chroma,
        hue:
            ((Math.atan2(sine, cosine) * HUE_DEGREES) / TWO_PI + HUE_DEGREES) %
            HUE_DEGREES,
    };
}

/** Reads no more than a 64 by 64 RGBA sample. Returns null for unusable images. */
export function coverColorFromPixels(
    pixels: Uint8ClampedArray,
): ArtworkColor | null {
    const samples = histogram(pixels);
    const dominant = dominantBin(samples.counts);
    const pixelCount = Math.min(pixels.length / 4, 64 * 64);
    const image = { counts: samples.counts, dominant, pixelCount };
    let bestScore = 0;
    let selected: ArtworkColor | null = null;
    for (let bin = 0; bin < COVER_COLOR.bins; bin += 1) {
        const coverage = smooth(samples.counts, bin);
        if (coverage < pixelCount * COVER_COLOR.minimumCoverage) {
            continue;
        }
        const meanChroma = smooth(samples.chromas, bin) / coverage;
        const sin = smooth(samples.sine, bin);
        const cos = smooth(samples.cosine, bin);
        const coherence = Math.min(
            1,
            Math.hypot(sin, cos) / smooth(samples.chromas, bin),
        );
        const score = candidateScore(
            bin,
            { chroma: meanChroma, coherence, coverage },
            image,
        );
        if (score > bestScore) {
            selected = representativeColor(meanChroma, sin, cos);
            bestScore = score;
        }
    }
    return selected;
}

export function fallbackColor(identity: ArtworkIdentity): ArtworkColor {
    return {
        chroma: COVER_COLOR.fallbackChroma,
        hue: artworkSeed(identity) % HUE_DEGREES,
    };
}

export function paletteForColor(color: ArtworkColor): ArtworkPalette {
    const chroma = Math.max(
        COVER_COLOR.lowPaletteChroma,
        Math.min(COVER_COLOR.highPaletteChroma, color.chroma),
    );
    return {
        bands: BAND_LIGHTNESS.map((lightness, index) =>
            hex(lightness, chroma * (BAND_CHROMA[index] ?? 1), color.hue),
        ) as [string, ...string[]],
        highlight: hex(0.96, chroma * 0.24, color.hue),
        ink: hex(0.15, chroma * 0.42, color.hue),
        name: "Cover",
    };
}
