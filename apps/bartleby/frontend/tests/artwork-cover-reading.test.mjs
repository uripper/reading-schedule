/** Verifies that a landscape waits for its cover's colors, and is drawn once. */
import assert from "node:assert/strict";
import test from "node:test";
import { cachedCoverPalette } from "../dist/renderer/artwork/artwork-cover-colors.js";
import {
    prepareCovers,
    readCover,
} from "../dist/renderer/artwork/artwork-cover-reader.js";
import { halvedSizes } from "../dist/renderer/artwork/artwork-cover-sample.js";
import { createBookArtwork } from "../dist/renderer/artwork/book-artwork.js";
import { createCover } from "../dist/renderer/books/cover-node.js";
import { installFakeDom } from "./helpers/fake-dom.mjs";

const ULYSSES = { author: "James Joyce", pagesTotal: 730, title: "Ulysses" };
const LOCAL = "http://asset.localhost";

function fakeContext(canvas, state) {
    return new Proxy(
        { canvas },
        {
            get: (target, name) => {
                if (name in target) {
                    return target[name];
                }
                return () => {
                    if (name === "getImageData") {
                        state.readings += 1;
                        return {
                            data: new Uint8ClampedArray([115, 40, 155, 255]),
                        };
                    }
                    if (name === "drawImage" && canvas === state.canvas) {
                        state.draws += 1;
                    }
                    return {};
                };
            },
        },
    );
}

function fakeCanvas(state) {
    const CANVAS = {
        clientHeight: 40,
        clientWidth: 40,
        height: 0,
        isConnected: true,
        width: 0,
    };
    return Object.assign(CANVAS, {
        getContext: () => fakeContext(CANVAS, state),
    });
}

/** A page whose covers load when the test says so. */
function pageHarness(context) {
    context.mock.timers.enable({ apis: ["setTimeout"] });
    const STATE = { draws: 0, images: [], readings: 0 };
    const GLOBALS = {
        Image: class {
            naturalHeight = 1;
            naturalWidth = 1;
            constructor() {
                STATE.images.push(this);
            }
            decode() {
                return new Promise((resolve, reject) => {
                    this.load = resolve;
                    this.fail = () => reject(new Error("missing"));
                });
            }
        },
        ImageData: class {},
        ResizeObserver: class {
            observe() {
                return undefined;
            }
            disconnect() {
                return undefined;
            }
        },
        devicePixelRatio: 1,
        document: {
            baseURI: "http://bartleby.test/",
            createElement: () => fakeCanvas(STATE),
            documentElement: { dataset: { reduceMotion: "true" } },
        },
        matchMedia: () => ({ matches: true }),
    };
    for (const [NAME, value] of Object.entries(GLOBALS)) {
        const BEFORE = Object.getOwnPropertyDescriptor(globalThis, NAME);
        Object.defineProperty(globalThis, NAME, { configurable: true, value });
        context.after(() => {
            delete globalThis[NAME];
            if (BEFORE) {
                Object.defineProperty(globalThis, NAME, BEFORE);
            }
        });
    }
    STATE.canvas = fakeCanvas(STATE);
    STATE.settle = async () => {
        await new Promise((resolve) => {
            setImmediate(resolve);
        });
        context.mock.timers.tick(0);
        for (let slice = 0; slice < 500; slice += 1) {
            context.mock.timers.tick(1);
        }
    };
    return STATE;
}

test("a landscape waits for its cover's colors and is drawn once in them", async (context) => {
    const PAGE = pageHarness(context);
    const ARTWORK = createBookArtwork(PAGE.canvas);
    ARTWORK.show(ULYSSES, `${LOCAL}/waits.png`);
    await PAGE.settle();
    assert.equal(PAGE.draws, 0);
    PAGE.images[0].load();
    await PAGE.settle();
    assert.equal(PAGE.draws, 1);
    assert.equal(
        cachedCoverPalette(ULYSSES, `${LOCAL}/waits.png`)?.name,
        "Cover",
    );
});

test("a cover that arrives for another book draws nothing", async (context) => {
    const PAGE = pageHarness(context);
    const ARTWORK = createBookArtwork(PAGE.canvas);
    ARTWORK.show(ULYSSES, `${LOCAL}/left.png`);
    ARTWORK.show(ULYSSES, `${LOCAL}/chosen.png`);
    PAGE.images[0].load();
    await PAGE.settle();
    assert.equal(PAGE.draws, 0);
    PAGE.images[1].load();
    await PAGE.settle();
    assert.equal(PAGE.draws, 1);
});

test("a cover that fails to load leaves the book its own colors", async (context) => {
    const PAGE = pageHarness(context);
    createBookArtwork(PAGE.canvas).show(ULYSSES, `${LOCAL}/missing.png`);
    PAGE.images[0].fail();
    await PAGE.settle();
    assert.equal(PAGE.draws, 1);
});

test("a cover that never loads stops being waited for, and never recolors", async (context) => {
    const PAGE = pageHarness(context);
    createBookArtwork(PAGE.canvas).show(ULYSSES, `${LOCAL}/slow.png`);
    context.mock.timers.tick(5000);
    await PAGE.settle();
    assert.equal(PAGE.draws, 1);
    PAGE.images[0].load();
    await PAGE.settle();
    assert.equal(PAGE.draws, 1);
});

test("a remote cover, whose pixels are private, is not waited for", async (context) => {
    const PAGE = pageHarness(context);
    createBookArtwork(PAGE.canvas).show(ULYSSES, "https://example.org/a.png");
    await PAGE.settle();
    assert.equal(PAGE.images.length, 0);
    assert.equal(PAGE.draws, 1);
});

test("a large cover is halved to just above its sample, and a small one kept", () => {
    const SIZES = halvedSizes({ height: 1800, width: 1200 });
    assert.deepEqual(
        SIZES.map(({ width }) => width),
        [600, 300, 150, 75],
    );
    assert.deepEqual(halvedSizes({ height: 60, width: 40 }), []);
    assert.deepEqual(halvedSizes({ height: 0, width: 0 }), []);
});

test("a cover is read once however often it is asked for", async (context) => {
    const PAGE = pageHarness(context);
    const READS = [
        readCover(ULYSSES, "/once.png"),
        readCover(ULYSSES, "/once.png"),
    ];
    assert.equal(PAGE.images.length, 1);
    PAGE.images[0].load();
    await Promise.all(READS);
    await readCover(ULYSSES, "/once.png");
    assert.equal(PAGE.images.length, 1);
    assert.equal(PAGE.readings, 1);
});

test("upcoming covers are read one at a time, and a newer list replaces them", async (context) => {
    const PAGE = pageHarness(context);
    const books = (...names) =>
        names.map((name) => ({ coverSource: name, identity: ULYSSES }));
    const PREPARED = [
        prepareCovers(books("/first.png", "/dropped.png")),
        prepareCovers(books("/first.png", "/next.png", "")),
    ];
    assert.deepEqual(
        PAGE.images.map(({ src }) => src),
        ["/first.png"],
    );
    PAGE.images[0].load();
    await PAGE.settle();
    assert.deepEqual(
        PAGE.images.map(({ src }) => src),
        ["/first.png", "/next.png"],
    );
    PAGE.images[1].fail();
    await Promise.all(PREPARED);
});

test("showing a cover outside a landscape reads none of its pixels", (context) => {
    const DOM = installFakeDom();
    context.after(() => DOM.restore());
    context.mock.timers.enable({ apis: ["setTimeout"] });
    const COVER = createCover({
        artwork: ULYSSES,
        loading: "lazy",
        src: "/shelf.png",
        title: "Ulysses",
    });
    const [IMAGE] = COVER.children;
    let pixelReads = 0;
    Object.defineProperty(IMAGE, "naturalWidth", {
        get: () => {
            pixelReads += 1;
            return 300;
        },
    });
    IMAGE.naturalHeight = 400;
    COVER.style.setProperty = () => undefined;
    IMAGE.dispatch("load");
    const BEFORE = pixelReads;
    context.mock.timers.tick(100);
    assert.equal(pixelReads, BEFORE);
});
