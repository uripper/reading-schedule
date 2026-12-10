/** Pins the WCAG contrast math the apps' palette tests rely on. */
import assert from "node:assert/strict";
import test from "node:test";
import {
    contrastRatio,
    hexChannels,
    mixChannels,
} from "../scripts/contrast.mjs";

test("black on white is 21:1 and a color on itself is 1:1", () => {
    assert.equal(
        contrastRatio(hexChannels("#000000"), hexChannels("#ffffff")),
        21,
    );
    assert.equal(
        contrastRatio(hexChannels("#246b61"), hexChannels("#246b61")),
        1,
    );
});

test("the ratio does not depend on which color is the text", () => {
    const A = hexChannels("#246b61");
    const B = hexChannels("#f1f9f8");
    assert.equal(contrastRatio(A, B), contrastRatio(B, A));
});

test("WCAG's mid grey example is about 4.5:1 on white", () => {
    const RATIO = contrastRatio(hexChannels("#767676"), hexChannels("#ffffff"));
    assert.ok(Math.abs(RATIO - 4.54) < 0.01, String(RATIO));
});

test("mixing follows color-mix(in srgb, a p%, b)", () => {
    assert.deepEqual(
        mixChannels(hexChannels("#ffffff"), hexChannels("#000000"), 0.25),
        [0.25, 0.25, 0.25],
    );
});

test("a malformed hex color fails loudly", () => {
    assert.throws(() => hexChannels("teal"), /hex color/u);
});
