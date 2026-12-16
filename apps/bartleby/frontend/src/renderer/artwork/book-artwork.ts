/** Keeps a canvas showing the landscape drawn from the current book's metadata. */
import {
    cachedCoverPalette,
    coverPaletteKey,
    onCoverPalette,
} from "./artwork-cover-colors.ts";
import {
    hasSettledColors,
    prepareCovers,
    readCover,
} from "./artwork-cover-reader.ts";
import type { CoveredBook } from "./artwork-cover-reader.ts";
import { artworkPixelFrame } from "./artwork-frame.ts";
import type { PixelFrame } from "./artwork-layer.ts";
import type { ArtworkPalette } from "./artwork-palettes.ts";
import { artworkKey } from "./artwork-seed.ts";
import type { ArtworkIdentity } from "./artwork-seed.ts";
import { connectSurface } from "./artwork-surface.ts";
import type { ArtworkSurface } from "./artwork-surface.ts";

export type { ArtworkIdentity } from "./artwork-seed.ts";

export interface BookArtwork {
    show(identity: ArtworkIdentity | null, coverSource?: string): void;
    /** Readies landscapes that may be shown next, most likely first. */
    prewarm(books: readonly CoveredBook[]): void;
    destroy(): void;
}

interface Landscape {
    readonly key: string;
    readonly identity: ArtworkIdentity | null;
    readonly coverSource: string;
    /** Undefined while the cover is still being read. */
    readonly palette: ArtworkPalette | null | undefined;
}

/** What a stage was last asked to draw. */
interface Drawn {
    readonly key: string;
    readonly frame: PixelFrame;
}

const RESIZE_SETTLE_MS = 140;
/** A cover not read by now leaves the book in its own colors. */
const COVER_WAIT_MS = 1500;

/** Draws nothing in the wrong colors by leaving unread covers undefined. */
function settledPalette(
    identity: ArtworkIdentity | null,
    coverSource: string,
): ArtworkPalette | null | undefined {
    if (identity === null) {
        return null;
    }
    return hasSettledColors({ coverSource, identity })
        ? cachedCoverPalette(identity, coverSource)
        : undefined;
}

function prefersStillness(): boolean {
    return (
        document.documentElement.dataset["reduceMotion"] === "true" ||
        globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
}

function isSameFrame(one: PixelFrame, other: PixelFrame): boolean {
    return one.width === other.width && one.height === other.height;
}

class ArtworkStage implements BookArtwork {
    #canvas: HTMLCanvasElement;
    readonly #observer: ResizeObserver;
    #surface: ArtworkSurface | null = null;
    #landscape: Landscape | null = null;
    #drawn: Drawn | null = null;
    #upcoming: readonly ArtworkIdentity[] = [];
    #coverTimer: ReturnType<typeof setTimeout> | undefined = undefined;
    #settleTimer: ReturnType<typeof setTimeout> | undefined = undefined;
    #isDestroyed = false;
    readonly #stopPalette: () => void;

    public constructor(canvas: HTMLCanvasElement) {
        this.#canvas = canvas;
        this.#observer = new ResizeObserver(() => this.#handleResize());
        this.#stopPalette = onCoverPalette((key) => this.#handlePalette(key));
        this.#observer.observe(canvas);
        this.#connect();
    }

    public show(identity: ArtworkIdentity | null, coverSource = ""): void {
        const key =
            identity === null
                ? "bookless"
                : `${artworkKey(identity)}|${coverSource}`;
        if (key !== this.#landscape?.key) {
            clearTimeout(this.#coverTimer);
            this.#coverTimer = undefined;
            const palette = settledPalette(identity, coverSource);
            this.#landscape = { coverSource, identity, key, palette };
            this.#draw(this.#landscape, true);
        }
    }

    #handlePalette(key: string): void {
        const { coverSource, identity } = this.#landscape ?? {};
        if (identity && coverPaletteKey(identity, coverSource ?? "") === key) {
            this.#settleColors(cachedCoverPalette(identity, coverSource ?? ""));
        }
    }

    /** Colors are settled once, so a drawn landscape never changes them. */
    #settleColors(palette: ArtworkPalette | null): void {
        if (this.#landscape !== null && this.#landscape.palette === undefined) {
            clearTimeout(this.#coverTimer);
            this.#landscape = { ...this.#landscape, palette };
            this.#draw(this.#landscape, true);
        }
    }

    /** Plans the landscape meanwhile, so it is drawn as soon as the cover is read. */
    #awaitCover({ coverSource, identity }: Landscape, frame: PixelFrame): void {
        if (identity === null || this.#coverTimer !== undefined) {
            return;
        }
        this.#coverTimer = setTimeout(() => {
            this.#settleColors(null);
        }, COVER_WAIT_MS);
        this.#surface?.prewarm(this.#planned(), frame);
        readCover(identity, coverSource).catch((error: unknown) => {
            reportError(error);
        });
    }

    public prewarm(books: readonly CoveredBook[]): void {
        this.#upcoming = books.map(({ identity }) => identity);
        const frame = artworkPixelFrame(this.#canvas);
        if (frame !== null) {
            this.#surface?.prewarm(this.#planned(), frame);
        }
        prepareCovers(books).catch((error: unknown) => {
            reportError(error);
        });
    }

    /** Books to plan ahead, with a book still waiting for its cover first. */
    #planned(): readonly ArtworkIdentity[] {
        const { identity, palette } = this.#landscape ?? {};
        return identity && palette === undefined
            ? [identity, ...this.#upcoming]
            : this.#upcoming;
    }

    public destroy(): void {
        this.#isDestroyed = true;
        clearTimeout(this.#coverTimer);
        clearTimeout(this.#settleTimer);
        this.#observer.disconnect();
        this.#stopPalette();
        this.#surface?.close();
        this.#surface = null;
    }

    #connect(): void {
        const connecting = connectSurface(this.#canvas, () => {
            this.#replaceCanvas();
        });
        if (connecting instanceof Promise) {
            connecting
                .then((surface) => {
                    this.#use(surface);
                })
                .catch((error: unknown) => {
                    throw new Error("The landscape cannot be drawn.", {
                        cause: error,
                    });
                });
        } else {
            this.#use(connecting);
        }
    }

    /** Draws what was asked for while the stage was still connecting. */
    #use(surface: ArtworkSurface | null): void {
        if (this.#isDestroyed) {
            surface?.close();
            return;
        }
        this.#surface = surface;
        if (this.#landscape !== null) {
            this.#draw(this.#landscape, true);
        }
    }

    /** A canvas lost with its worker gives way to a fresh one. */
    #replaceCanvas(): void {
        const lost = this.#canvas;
        const fresh = document.createElement("canvas");
        for (const { name, value } of lost.attributes) {
            if (name !== "width" && name !== "height") {
                fresh.setAttribute(name, value);
            }
        }
        lost.replaceWith(fresh);
        this.#observer.unobserve(lost);
        this.#observer.observe(fresh);
        this.#canvas = fresh;
        this.#surface = null;
        this.#drawn = null;
        this.#connect();
    }

    /** Draws at once on first reveal, and otherwise after the size settles. */
    #handleResize(): void {
        clearTimeout(this.#settleTimer);
        if (!this.#canvas.isConnected) {
            this.destroy();
            return;
        }
        const frame = artworkPixelFrame(this.#canvas);
        if (frame === null || this.#landscape === null) {
            return;
        }
        if (this.#drawn?.key !== this.#landscape.key) {
            this.#draw(this.#landscape, false);
        } else if (!isSameFrame(this.#drawn.frame, frame)) {
            this.#settleTimer = setTimeout(
                () => this.#redraw(),
                RESIZE_SETTLE_MS,
            );
        }
    }

    #redraw(): void {
        if (this.#landscape !== null) {
            this.#draw(this.#landscape, false);
        }
    }

    /** A stage that is hidden, connecting, or without its colors draws later. */
    #draw(landscape: Landscape, mayAnimate: boolean): void {
        const { identity, key, palette } = landscape;
        const frame = artworkPixelFrame(this.#canvas);
        if (frame === null || this.#surface === null) {
            return;
        }
        if (palette === undefined) {
            this.#awaitCover(landscape, frame);
            return;
        }
        clearTimeout(this.#settleTimer);
        const opensEmpty = identity === null && this.#drawn === null;
        const isAnimated = mayAnimate && !opensEmpty && !prefersStillness();
        this.#drawn = { frame, key };
        this.#surface.draw({ frame, identity, isAnimated, palette });
        this.#surface.prewarm(this.#upcoming, frame);
    }
}

/** The canvas must get its size from CSS, not from its pixel dimensions. */
export function createBookArtwork(canvas: HTMLCanvasElement): BookArtwork {
    if (typeof ResizeObserver === "undefined") {
        return {
            destroy: () => undefined,
            prewarm: () => undefined,
            show: () => undefined,
        };
    }
    return new ArtworkStage(canvas);
}
