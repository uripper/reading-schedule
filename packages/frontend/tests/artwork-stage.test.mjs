/** Exercises the artwork stage's drawing, animation, and resize behavior. */
import assert from "node:assert/strict";
import test from "node:test";
import { rememberCoverImage } from "../dist/renderer/artwork/artwork-cover-colors.js";
import { createBookArtwork } from "../dist/renderer/artwork/book-artwork.js";

const ULYSSES = { author: "James Joyce", pagesTotal: 730, title: "Ulysses" };
const DUBLINERS = {
    author: "James Joyce",
    pagesTotal: 152,
    title: "Dubliners",
};

function fakeCanvas(width = 0, height = 0) {
    const CALLS = [];
    const CANVAS = {
        clientHeight: height,
        clientWidth: width,
        height,
        isConnected: true,
        width,
    };
    const CONTEXT = new Proxy(
        { canvas: CANVAS },
        {
            get: (target, name) =>
                name in target
                    ? target[name]
                    : (...args) => {
                          CALLS.push([name, ...args]);
                          return {};
                      },
        },
    );
    return Object.assign(CANVAS, {
        calls: CALLS,
        draws: () => CALLS.filter(([name]) => name === "drawImage").length,
        getContext: () => CONTEXT,
    });
}

function installGlobals(context, globals) {
    for (const [NAME, VALUE] of Object.entries(globals)) {
        const BEFORE = Object.getOwnPropertyDescriptor(globalThis, NAME);
        Object.defineProperty(globalThis, NAME, {
            configurable: true,
            value: VALUE,
            writable: true,
        });
        context.after(() => {
            if (BEFORE) {
                Object.defineProperty(globalThis, NAME, BEFORE);
            } else {
                delete globalThis[NAME];
            }
        });
    }
}

function stageGlobals(state, reduced, setting) {
    return {
        ImageData: class {},
        ResizeObserver: class {
            constructor(callback) {
                state.resize = callback;
            }
            observe() {
                return undefined;
            }
            disconnect() {
                state.disconnected = true;
            }
        },
        cancelAnimationFrame: (id) => state.frames.delete(id),
        devicePixelRatio: 1,
        document: {
            createElement: () => fakeCanvas(),
            documentElement: { dataset: { reduceMotion: setting } },
        },
        matchMedia: () => ({ matches: reduced }),
        requestAnimationFrame: (callback) => {
            state.frames.set(state.nextFrame, callback);
            state.nextFrame += 1;
            return state.nextFrame - 1;
        },
    };
}

function stageHarness(context, { reduced = false, setting = "false" } = {}) {
    const STATE = { frames: new Map(), disconnected: false, nextFrame: 1 };
    installGlobals(context, stageGlobals(STATE, reduced, setting));
    context.mock.timers.enable({ apis: ["setTimeout"] });
    /** Lets sliced drawing run to its end. */
    STATE.finishDrawing = () => {
        for (let slice = 0; slice < 2000; slice += 1) {
            context.mock.timers.tick(1);
        }
    };
    STATE.frame = (nowMs) => {
        const PENDING = [...STATE.frames.values()];
        STATE.frames.clear();
        for (const CALLBACK of PENDING) {
            CALLBACK(nowMs);
        }
    };
    return STATE;
}

test("a book animates to its finished artwork and then stops drawing", (context) => {
    const STAGE = stageHarness(context);
    const CANVAS = fakeCanvas(120, 100);
    createBookArtwork(CANVAS).show(ULYSSES);
    STAGE.finishDrawing();
    assert.equal(CANVAS.width, 240);
    for (const NOW of [5000, 5550, 6090]) {
        STAGE.frame(NOW);
        assert.equal(STAGE.frames.size, 1);
    }
    STAGE.frame(6100);
    assert.equal(STAGE.frames.size, 0);
    assert.ok(CANVAS.draws() > 0);
});

test("showing a book draws nothing until the click has been handled", (context) => {
    const STAGE = stageHarness(context);
    const CANVAS = fakeCanvas(120, 100);
    createBookArtwork(CANVAS).show(ULYSSES);
    assert.equal(CANVAS.calls.length, 0);
    assert.equal(STAGE.frames.size, 0);
    STAGE.finishDrawing();
});

test("showing the same book again changes nothing", (context) => {
    const STAGE = stageHarness(context);
    const ARTWORK = createBookArtwork(fakeCanvas(120, 100));
    ARTWORK.show(ULYSSES);
    STAGE.finishDrawing();
    const BEFORE = STAGE.nextFrame;
    ARTWORK.show({ ...ULYSSES });
    STAGE.finishDrawing();
    assert.equal(STAGE.nextFrame, BEFORE);
});

test("a late cover recolors the selected book and an old cover cannot replace it", (context) => {
    const STAGE = stageHarness(context, { reduced: true });
    const CANVAS = fakeCanvas(120, 100);
    const ARTWORK = createBookArtwork(CANVAS);
    ARTWORK.show(ULYSSES, "new-cover");
    STAGE.finishDrawing();
    const originalCreate = globalThis.document.createElement.bind(
        globalThis.document,
    );
    globalThis.document.createElement = () => ({
        getContext: () => ({
            drawImage: () => undefined,
            getImageData: () => ({
                data: new Uint8ClampedArray([115, 40, 155, 255]),
            }),
        }),
    });
    rememberCoverImage(ULYSSES, "old-cover", {
        naturalHeight: 1,
        naturalWidth: 1,
    });
    STAGE.finishDrawing();
    assert.equal(CANVAS.draws(), 1);
    rememberCoverImage(ULYSSES, "new-cover", {
        naturalHeight: 1,
        naturalWidth: 1,
    });
    globalThis.document.createElement = originalCreate;
    STAGE.finishDrawing();
    assert.equal(CANVAS.draws(), 2);
    ARTWORK.destroy();
});

test("switching before a landscape is ready draws only the last one", (context) => {
    const STAGE = stageHarness(context);
    const ARTWORK = createBookArtwork(fakeCanvas(120, 100));
    ARTWORK.show(ULYSSES);
    ARTWORK.show(DUBLINERS);
    STAGE.finishDrawing();
    assert.equal(STAGE.nextFrame, 2);
});

test("switching mid-animation leaves one animation running", (context) => {
    const STAGE = stageHarness(context);
    const ARTWORK = createBookArtwork(fakeCanvas(120, 100));
    ARTWORK.show(ULYSSES);
    STAGE.finishDrawing();
    STAGE.frame(0);
    ARTWORK.show(DUBLINERS);
    STAGE.finishDrawing();
    assert.equal(STAGE.frames.size, 1);
    ARTWORK.destroy();
    assert.equal(STAGE.frames.size, 0);
    assert.ok(STAGE.disconnected);
});

for (const { name, ...options } of [
    { name: "the system asks for less motion", reduced: true },
    { name: "the app's own setting asks for less motion", setting: "true" },
]) {
    test(`artwork appears without animation when ${name}`, (context) => {
        const STAGE = stageHarness(context, options);
        const CANVAS = fakeCanvas(120, 100);
        createBookArtwork(CANVAS).show(ULYSSES);
        STAGE.finishDrawing();
        assert.equal(STAGE.frames.size, 0);
        assert.equal(CANVAS.draws(), 1);
    });
}

test("no book shows the base landscape without animation", (context) => {
    const STAGE = stageHarness(context);
    const CANVAS = fakeCanvas(120, 100);
    createBookArtwork(CANVAS).show(null);
    STAGE.finishDrawing();
    assert.equal(STAGE.frames.size, 0);
    assert.equal(CANVAS.draws(), 1);
});

test("a hidden stage draws when it is first revealed", (context) => {
    const STAGE = stageHarness(context);
    const CANVAS = fakeCanvas(0, 0);
    createBookArtwork(CANVAS).show(ULYSSES);
    STAGE.resize();
    STAGE.finishDrawing();
    assert.equal(CANVAS.draws(), 0);
    CANVAS.clientWidth = 120;
    CANVAS.clientHeight = 100;
    STAGE.resize();
    STAGE.finishDrawing();
    assert.equal(CANVAS.draws(), 1);
    assert.equal(STAGE.frames.size, 0);
});

test("returning to a stage that already shows its book draws nothing", (context) => {
    const STAGE = stageHarness(context, { reduced: true });
    const CANVAS = fakeCanvas(120, 100);
    createBookArtwork(CANVAS).show(ULYSSES);
    STAGE.finishDrawing();
    for (const WIDTH of [0, 120]) {
        CANVAS.clientWidth = WIDTH;
        STAGE.resize();
        STAGE.finishDrawing();
    }
    assert.equal(CANVAS.draws(), 1);
});

test("a book chosen while the stage is hidden shows when it returns", (context) => {
    const STAGE = stageHarness(context, { reduced: true });
    const CANVAS = fakeCanvas(120, 100);
    const ARTWORK = createBookArtwork(CANVAS);
    ARTWORK.show(ULYSSES);
    STAGE.finishDrawing();
    CANVAS.clientWidth = 0;
    STAGE.resize();
    ARTWORK.show(DUBLINERS);
    CANVAS.clientWidth = 120;
    STAGE.resize();
    STAGE.finishDrawing();
    assert.equal(CANVAS.draws(), 2);
});

test("resizing redraws once after the size settles, without animating", (context) => {
    const STAGE = stageHarness(context, { reduced: true });
    const CANVAS = fakeCanvas(120, 100);
    createBookArtwork(CANVAS).show(ULYSSES);
    STAGE.finishDrawing();
    for (const WIDTH of [130, 140, 150]) {
        CANVAS.clientWidth = WIDTH;
        STAGE.resize();
    }
    assert.equal(CANVAS.draws(), 1);
    STAGE.finishDrawing();
    assert.equal(CANVAS.draws(), 2);
    assert.equal(CANVAS.width, 300);
    assert.equal(STAGE.frames.size, 0);
});

test("a resize during an animation ends on finished artwork", (context) => {
    const STAGE = stageHarness(context);
    const CANVAS = fakeCanvas(120, 100);
    createBookArtwork(CANVAS).show(ULYSSES);
    STAGE.finishDrawing();
    STAGE.frame(0);
    CANVAS.clientWidth = 150;
    STAGE.resize();
    STAGE.finishDrawing();
    assert.equal(STAGE.frames.size, 0);
    assert.equal(CANVAS.width, 300);
});

test("a stage removed from the page stops watching it", (context) => {
    const STAGE = stageHarness(context);
    const CANVAS = fakeCanvas(120, 100);
    createBookArtwork(CANVAS).show(ULYSSES);
    CANVAS.isConnected = false;
    STAGE.resize();
    STAGE.finishDrawing();
    assert.ok(STAGE.disconnected);
    assert.equal(CANVAS.draws(), 0);
});

test("a canvas without a 2D context is left alone", (context) => {
    stageHarness(context);
    const CANVAS = { getContext: () => null };
    const ARTWORK = createBookArtwork(CANVAS);
    ARTWORK.show(ULYSSES);
    ARTWORK.show(null);
    ARTWORK.prewarm([DUBLINERS]);
    ARTWORK.destroy();
});
