/** Verifies the order in which artwork layers appear. */
import assert from "node:assert/strict";
import test from "node:test";
import {
    artworkFrame,
    ARTWORK_DURATION_MS,
} from "../dist/renderer/artwork/artwork-timeline.js";

test("a switch starts on the previous landscape alone", () => {
    assert.deepEqual(artworkFrame(0), {
        bands: 0,
        contours: 0,
        hachures: 0,
        previous: 1,
        stipple: 0,
    });
});

test("a switch ends on the finished landscape", () => {
    assert.equal(ARTWORK_DURATION_MS, 1100);
    assert.deepEqual(artworkFrame(ARTWORK_DURATION_MS), {
        bands: 1,
        contours: 1,
        hachures: 1,
        previous: 0,
        stipple: 1,
    });
});

test("each layer keeps its own window", () => {
    assert.equal(artworkFrame(350).previous, 0);
    assert.ok(artworkFrame(340).previous > 0);
    assert.ok(artworkFrame(450).bands < 1);
    assert.equal(artworkFrame(460).bands, 1);
    assert.equal(artworkFrame(140).contours, 0);
    assert.ok(artworkFrame(1000).contours < 1);
    assert.equal(artworkFrame(400).hachures, 0);
    assert.equal(artworkFrame(850).hachures, 1);
    assert.equal(artworkFrame(450).stipple, 0);
    assert.equal(artworkFrame(900).stipple, 1);
    assert.equal(artworkFrame(230).bands, 0.5);
});
