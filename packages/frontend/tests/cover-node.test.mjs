/** Verifies that a book without a usable image is covered by its title. */
import assert from "node:assert/strict";
import test from "node:test";

import {
    createCover,
    whenCoverSized,
} from "../dist/renderer/books/cover-node.js";
import { installFakeDom } from "./helpers/fake-dom.mjs";

function cover(context, src) {
    const DOM = installFakeDom();
    context.after(() => DOM.restore());
    return createCover({ loading: "lazy", src, title: "Emma" });
}

test("a book without an image shows its title", (context) => {
    const COVER = cover(context, "");
    assert.equal(COVER.children.at(-1).className, "cover-title");
    assert.equal(COVER.children.at(-1).textContent, "Emma");
});

test("an image that fails to load gives way to the title", (context) => {
    const COVER = cover(context, "missing.jpg");
    const [IMAGE] = COVER.children;
    assert.equal(IMAGE.src, "missing.jpg");
    IMAGE.dispatch("error");
    assert.equal(COVER.children.at(-1).textContent, "Emma");
});

test("a loaded cover takes the shape of its image", (context) => {
    const COVER = cover(context, "square.jpg");
    const [IMAGE] = COVER.children;
    IMAGE.naturalWidth = 300;
    IMAGE.naturalHeight = 400;
    const STYLE = new Map();
    COVER.style.setProperty = (name, value) => STYLE.set(name, value);
    IMAGE.dispatch("load");
    assert.equal(STYLE.get("--cover-ratio"), "0.75");
    assert.equal(STYLE.get("--cover-natural-width"), "300px");
});

test("local Tauri covers request pixels without tainting the sampling canvas", (context) => {
    const COVER = cover(context, "http://asset.localhost/book.png");
    const [IMAGE] = COVER.children;
    assert.equal(IMAGE.crossOrigin, "anonymous");
});

test("ordinary remote covers keep their existing display behavior", (context) => {
    const COVER = cover(context, "https://example.org/book.png");
    const [IMAGE] = COVER.children;
    assert.notEqual(IMAGE.crossOrigin, "anonymous");
});

test("an image seen before gives a new cover its shape at once", (context) => {
    const [IMAGE] = cover(context, "seen.jpg").children;
    IMAGE.naturalWidth = 300;
    IMAGE.naturalHeight = 400;
    IMAGE.dispatch("load");
    const AGAIN = createCover({ loading: "eager", src: "seen.jpg", title: "" });
    const SIZED = [];
    const { signal } = new AbortController();
    whenCoverSized(AGAIN, signal, () => SIZED.push("now"));
    assert.deepEqual(SIZED, ["now"]);
});

test("a cover of unknown shape is sized by its load, unless forgotten", (context) => {
    const COVER = cover(context, "unseen.jpg");
    const SIZED = [];
    const FORGOTTEN = new AbortController();
    whenCoverSized(COVER, FORGOTTEN.signal, () => SIZED.push("forgotten"));
    const { signal } = new AbortController();
    whenCoverSized(COVER, signal, () => SIZED.push("kept"));
    FORGOTTEN.abort();
    assert.deepEqual(SIZED, []);
    COVER.children[0].dispatch("load");
    assert.deepEqual(SIZED, ["kept"]);
});
