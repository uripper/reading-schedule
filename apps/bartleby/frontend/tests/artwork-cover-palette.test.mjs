/** Verifies cover color selection and deterministic missing-cover palettes. */
import assert from "node:assert/strict";
import test from "node:test";
import {
    cachedCoverPalette,
    rememberCoverImage,
} from "../dist/renderer/artwork/artwork-cover-colors.js";
import {
    coverColorFromPixels,
    fallbackColor,
    paletteForColor,
    scoreHueCandidate,
} from "../dist/renderer/artwork/artwork-cover-palette.js";

const BOOK = { author: "James Joyce", pagesTotal: 730, title: "Ulysses" };

test("candidate scoring rewards chroma and coherent hue", () => {
    const coverage = 0.04;
    const chroma = 0.12;
    assert.ok(
        Math.abs(
            scoreHueCandidate({ coverage, chroma, coherence: 1 }) -
                Math.sqrt(coverage) * chroma ** 0.65,
        ) < 1e-12,
    );
    assert.ok(
        Math.abs(
            scoreHueCandidate({ coverage, chroma, coherence: 0 }) -
                Math.sqrt(coverage) * chroma ** 0.65 * 0.25,
        ) < 1e-12,
    );
});

function pixels(colors) {
    return new Uint8ClampedArray(colors.flat());
}

test("parchment with small purple text chooses purple", () => {
    const image = pixels([
        ...Array.from({ length: 96 }, () => [224, 205, 160, 255]),
        ...Array.from({ length: 4 }, () => [115, 40, 155, 255]),
    ]);
    const color = coverColorFromPixels(image);
    assert.ok(color !== null);
    assert.ok(color.hue >= 270 && color.hue <= 330, String(color.hue));
});

test("a muted purple band survives a dark photographic cover", () => {
    const image = pixels([
        ...Array.from({ length: 120 }, () => [41, 39, 39, 255]),
        ...Array.from({ length: 55 }, () => [185, 176, 168, 255]),
        ...Array.from({ length: 25 }, () => [123, 101, 128, 255]),
    ]);
    const color = coverColorFromPixels(image);
    assert.ok(color !== null);
    assert.ok(color.hue >= 280 && color.hue <= 335, String(color.hue));
});

test("a red frame wins over a white page and grayscale photograph", () => {
    const image = pixels([
        ...Array.from({ length: 120 }, () => [243, 243, 243, 255]),
        ...Array.from({ length: 70 }, () => [70, 70, 70, 255]),
        ...Array.from({ length: 10 }, () => [188, 30, 54, 255]),
    ]);
    const color = coverColorFromPixels(image);
    assert.ok(color !== null);
    assert.ok(color.hue <= 25 || color.hue >= 345, String(color.hue));
});

test("single saturated color stays usable, but monochrome and transparency fall back", () => {
    assert.ok(coverColorFromPixels(pixels([[220, 30, 40, 255]])) !== null);
    assert.equal(coverColorFromPixels(pixels([[100, 100, 100, 255]])), null);
    assert.equal(coverColorFromPixels(pixels([[220, 30, 40, 0]])), null);
});

test("metadata fallback is stable and produces seven in-gamut bands", () => {
    const color = fallbackColor(BOOK);
    assert.deepEqual(color, fallbackColor({ ...BOOK, title: " ULYSSES " }));
    assert.notDeepEqual(color, fallbackColor({ ...BOOK, title: "Dubliners" }));
    const palette = paletteForColor(color);
    assert.equal(palette.bands.length, 7);
    assert.ok(
        [...palette.bands, palette.ink, palette.highlight].every((hex) =>
            /^#[0-9a-f]{6}$/iu.test(hex),
        ),
    );
});

test("a cover's palette is cached until its source changes", (context) => {
    const original = globalThis.document;
    let readings = 0;
    globalThis.document = {
        createElement: () => ({
            getContext: () => ({
                drawImage: () => undefined,
                getImageData: () => {
                    readings += 1;
                    return { data: pixels([[115, 40, 155, 255]]) };
                },
            }),
        }),
    };
    context.after(() => {
        globalThis.document = original;
    });
    const image = { naturalHeight: 1, naturalWidth: 1 };
    rememberCoverImage(BOOK, "cover-a", image);
    rememberCoverImage(BOOK, "cover-a", image);
    assert.equal(readings, 1);
    assert.equal(cachedCoverPalette(BOOK, "cover-a")?.name, "Cover");
    assert.equal(cachedCoverPalette(BOOK, "cover-b"), null);
    rememberCoverImage(BOOK, "cover-b", image);
    assert.equal(readings, 2);
});

test("blocked pixel access leaves a usable fallback", (context) => {
    const original = globalThis.document;
    globalThis.document = {
        createElement: () => ({
            getContext: () => ({
                drawImage: () => {
                    throw new Error("tainted");
                },
            }),
        }),
    };
    context.after(() => {
        globalThis.document = original;
    });
    rememberCoverImage(BOOK, "blocked-cover", {
        naturalHeight: 1,
        naturalWidth: 1,
    });
    assert.equal(cachedCoverPalette(BOOK, "blocked-cover"), null);
    assert.equal(paletteForColor(fallbackColor(BOOK)).bands.length, 7);
});
