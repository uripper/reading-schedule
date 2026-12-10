import assert from "node:assert/strict";
import test from "node:test";

import { isLocalAssetSource } from "../dist/renderer/books/cover-source.js";
import { setCoverPreview } from "../dist/renderer/books/form-state-helpers.js";
import { bookCoverSrc } from "../dist/renderer/books/model-normalize.js";

test("bookCoverSrc falls back to the remote cover when local path is empty", () => {
    const COVER = bookCoverSrc({
        cover_local_path: "   ",
        cover_url: " https://covers.example/pride-and-prejudice.jpg ",
    });

    assert.equal(COVER, "https://covers.example/pride-and-prejudice.jpg");
});

test("bookCoverSrc prefers a non-empty local cover path", () => {
    const COVER = bookCoverSrc({
        cover_local_path: " /tmp/pride-and-prejudice.webp ",
        cover_url: "https://covers.example/pride-and-prejudice.jpg",
    });

    assert.equal(COVER, "/tmp/pride-and-prejudice.webp");
});

test("only Tauri asset URLs opt into pixel-readable image loading", () => {
    assert.equal(isLocalAssetSource("asset://localhost/cover.jpg"), true);
    assert.equal(isLocalAssetSource("http://asset.localhost/cover.jpg"), true);
    assert.equal(isLocalAssetSource("https://covers.example/cover.jpg"), false);
});

test("dialog preview resets pixel access when its source changes", () => {
    const preview = {
        classList: { toggle: () => undefined },
        parentElement: null,
        src: "",
    };
    const refs = { coverPreview: preview };
    setCoverPreview(refs, "asset://localhost/book.jpg");
    assert.equal(preview.crossOrigin, "anonymous");
    setCoverPreview(refs, "https://covers.example/book.jpg");
    assert.equal(preview.crossOrigin, null);
});
