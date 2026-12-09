/** Verifies that book metadata alone decides an artwork's seed and palette. */
import assert from "node:assert/strict";
import test from "node:test";
import {
    ARTWORK_PALETTES,
    paletteForSeed,
} from "../dist/renderer/artwork/artwork-palettes.js";
import {
    artworkSeed,
    createRandom,
    hashText,
} from "../dist/renderer/artwork/artwork-seed.js";

const ULYSSES = { author: "James Joyce", pagesTotal: 730, title: "Ulysses" };

test("the text hash is 32-bit FNV-1a", () => {
    assert.equal(hashText(""), 0x81_1c_9d_c5);
    assert.equal(hashText("a"), 0xe4_0c_29_2c);
    assert.equal(hashText("foobar"), 0xbf_9c_f9_68);
});

test("case, spacing, and Unicode composition do not change the seed", () => {
    assert.equal(
        artworkSeed({
            ...ULYSSES,
            title: "  ULYSSES ",
            author: "james  joyce",
        }),
        artworkSeed(ULYSSES),
    );
    assert.equal(
        artworkSeed({ ...ULYSSES, title: "Café" }),
        artworkSeed({ ...ULYSSES, title: "Café" }),
    );
});

test("title, author, and page count each change the seed", () => {
    const SEEDS = [
        ULYSSES,
        { ...ULYSSES, title: "Dubliners" },
        { ...ULYSSES, author: "" },
        { ...ULYSSES, pagesTotal: 731 },
        { ...ULYSSES, pagesTotal: null },
        { ...ULYSSES, author: "", title: "Ulysses James Joyce" },
    ].map(artworkSeed);
    assert.equal(new Set(SEEDS).size, SEEDS.length);
});

test("reading progress never changes the seed", () => {
    assert.equal(
        artworkSeed({ ...ULYSSES, pagesRead: 400 }),
        artworkSeed(ULYSSES),
    );
});

test("a seed always replays the same random sequence inside the unit range", () => {
    const FIRST = createRandom(42);
    const SECOND = createRandom(42);
    for (let draw = 0; draw < 500; draw += 1) {
        const VALUE = FIRST();
        assert.equal(VALUE, SECOND());
        assert.ok(VALUE >= 0 && VALUE < 1);
    }
});

test("books reach every seven-band palette", () => {
    const NAMES = new Set(
        Array.from({ length: 60 }, (_, index) =>
            paletteForSeed(artworkSeed({ ...ULYSSES, pagesTotal: index })),
        ).map((palette) => palette.name),
    );
    assert.equal(NAMES.size, ARTWORK_PALETTES.length);
    for (const PALETTE of ARTWORK_PALETTES) {
        assert.equal(PALETTE.bands.length, 7);
    }
});
