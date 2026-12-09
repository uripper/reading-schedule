/** Verifies that artwork is still drawn when its worker is missing or stops. */
import assert from "node:assert/strict";
import test from "node:test";
import {
    ArtworkWorker,
    awaitWorker,
} from "../dist/renderer/artwork/artwork-thread.js";
import { createBookArtwork } from "../dist/renderer/artwork/book-artwork.js";
import { WorkQueue } from "../dist/renderer/artwork/work-queue.js";

const ULYSSES = { author: "James Joyce", pagesTotal: 730, title: "Ulysses" };

class FakeWorker extends EventTarget {
    static latest = null;
    isTerminated = false;
    sent = [];

    constructor() {
        super();
        FakeWorker.latest = this;
    }

    postMessage(message) {
        this.sent.push(message);
    }

    terminate() {
        this.isTerminated = true;
    }

    answer(data) {
        this.dispatchEvent(new MessageEvent("message", { data }));
    }
}

/** A canvas that counts the pictures drawn on it by the page. */
function fakeCanvas(clientWidth, clientHeight) {
    const CANVAS = {
        attributes: [{ name: "id", value: "todayArtworkCanvas" }],
        clientHeight,
        clientWidth,
        draws: 0,
        height: 0,
        id: "",
        isConnected: true,
        isTransferred: false,
        replacement: null,
        width: 0,
    };
    const CONTEXT = new Proxy(
        { canvas: CANVAS },
        {
            get: (target, name) => {
                if (name in target) {
                    return target[name];
                }
                return () => {
                    CANVAS.draws += Number(name === "drawImage");
                    return {};
                };
            },
        },
    );
    return Object.assign(CANVAS, {
        getContext: () => CONTEXT,
        replaceWith: (node) => {
            CANVAS.replacement = node;
        },
        setAttribute: (name, value) => {
            CANVAS[name] = value;
        },
        transferControlToOffscreen: () => {
            assert.equal(CANVAS.isTransferred, false);
            CANVAS.isTransferred = true;
            return {};
        },
    });
}

function installHost() {
    Object.assign(globalThis, {
        HTMLCanvasElement: class {
            transferControlToOffscreen() {
                return {};
            }
        },
        ImageData: class {},
        OffscreenCanvas: class {},
        ResizeObserver: class {
            observe() {
                return undefined;
            }
            unobserve() {
                return undefined;
            }
            disconnect() {
                return undefined;
            }
        },
        Worker: FakeWorker,
        devicePixelRatio: 1,
        document: {
            createElement: () => fakeCanvas(40, 40),
            documentElement: { dataset: { reduceMotion: "true" } },
        },
        matchMedia: () => ({ matches: true }),
    });
}

async function settle(context) {
    await new Promise((resolve) => {
        setImmediate(resolve);
    });
    for (let slice = 0; slice < 1000; slice += 1) {
        context.mock.timers.tick(1);
    }
}

test("a worker that cannot load is given up", async () => {
    const WORKER = new FakeWorker();
    const READY = awaitWorker(WORKER);
    WORKER.dispatchEvent(new Event("error"));
    assert.equal(await READY, null);
    assert.ok(WORKER.isTerminated);
});

test("a worker that never answers is given up", async (context) => {
    context.mock.timers.enable({ apis: ["setTimeout"] });
    const WORKER = new FakeWorker();
    const READY = awaitWorker(WORKER);
    context.mock.timers.tick(10_000);
    assert.equal(await READY, null);
    assert.ok(WORKER.isTerminated);
});

test("a worker reads covers, and owes nothing once it dies", async () => {
    const FAKE = new FakeWorker();
    const WORKER = new ArtworkWorker(FAKE);
    const READ = WORKER.readCover("http://bartleby.test/read.png");
    const LOST = WORKER.readCover("http://bartleby.test/lost.png");
    const [{ id, type, url }] = FAKE.sent;
    assert.equal(type, "cover");
    assert.equal(url, "http://bartleby.test/read.png");
    FAKE.answer({ id, reading: { palette: null }, type: "cover" });
    assert.deepEqual(await READ, { palette: null });
    FAKE.dispatchEvent(new Event("error"));
    assert.equal(await LOST, null);
});

test("a host that refuses to start workers is drawn by the page", async (context) => {
    const THREAD =
        await import("../dist/renderer/artwork/artwork-thread.js?refusing");
    const { Worker: original } = globalThis;
    context.after(() => {
        globalThis.Worker = original;
    });
    globalThis.Worker = class {
        constructor() {
            throw new Error("Refused");
        }
    };
    assert.equal(await THREAD.artworkWorker(), null);
});

test("a stage whose worker dies is redrawn by the page on a fresh canvas", async (context) => {
    context.mock.timers.enable({ apis: ["setTimeout"] });
    installHost();
    const CANVAS = fakeCanvas(40, 40);
    const ARTWORK = createBookArtwork(CANVAS);
    ARTWORK.show(ULYSSES);
    assert.equal(CANVAS.isTransferred, false);

    FakeWorker.latest.answer({ type: "ready" });
    await settle(context);
    assert.ok(CANVAS.isTransferred);
    assert.deepEqual(
        FakeWorker.latest.sent.map(({ type }) => type),
        ["open", "draw", "prewarm"],
    );

    FakeWorker.latest.dispatchEvent(new Event("error"));
    await settle(context);
    assert.equal(CANVAS.replacement.id, "todayArtworkCanvas");
    assert.equal(CANVAS.replacement.draws, 1);

    const LATER = fakeCanvas(40, 40);
    createBookArtwork(LATER).show(ULYSSES);
    await settle(context);
    assert.equal(LATER.isTransferred, false);
    assert.equal(LATER.draws, 1);
});

test("work that fails does not stop the work after it", () => {
    const DEFERRED = [];
    const LOG = [];
    const QUEUE = new WorkQueue({
        defer: (callback) => DEFERRED.push(callback),
        now: () => 0,
        sliceMs: 5,
    });
    QUEUE.add(
        "bad",
        "urgent",
        // oxlint-disable-next-line require-yield
        (function* bad() {
            throw new Error("bad");
        })(),
    );
    QUEUE.add(
        "good",
        "urgent",
        (function* good() {
            yield;
            LOG.push("good");
        })(),
    );
    assert.throws(() => DEFERRED.shift()(), /bad/u);
    DEFERRED.shift()();
    assert.deepEqual(LOG, ["good"]);
});
