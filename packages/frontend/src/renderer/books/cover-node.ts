import { rememberCoverImage } from "../artwork/artwork-cover-colors.ts";
/** Builds the shared book cover: its image, or its landscape and title. */
import { createArtworkCover } from "../artwork/artwork-cover.ts";
import type { ArtworkIdentity } from "../artwork/artwork-seed.ts";
import { reserveImageShape, takeImageShape } from "./cover-shapes.ts";
import { isLocalAssetSource } from "./cover-source.ts";

interface CoverOptions {
    /** The book whose landscape stands in for a missing image. */
    readonly artwork?: ArtworkIdentity;
    /** Eager covers also load first, for the largest image on a screen. */
    readonly loading: "eager" | "lazy";
    readonly src: string;
    readonly title: string;
}

function coverTitle(title: string): HTMLElement {
    const NODE = document.createElement("span");
    NODE.className = "cover-title";
    NODE.textContent = title;
    return NODE;
}

function identityFromTitle(title: string): ArtworkIdentity {
    return { author: "", pagesTotal: null, title };
}

/** Shows the book's landscape, with its title where there is room to read it. */
function showTitle(cover: HTMLElement, options: CoverOptions): void {
    cover.replaceChildren();
    cover.classList.add("cover-artwork");
    cover.append(
        createArtworkCover(options.artwork ?? identityFromTitle(options.title)),
        coverTitle(options.title),
    );
}

interface CoverListeners {
    readonly onError: () => void;
    readonly onLoad: (image: HTMLImageElement) => void;
}

function coverImage(
    options: CoverOptions,
    listeners: CoverListeners,
): HTMLImageElement {
    const IMAGE = document.createElement("img");
    IMAGE.loading = options.loading;
    if (options.loading === "eager") {
        IMAGE.fetchPriority = "high";
        IMAGE.decoding = "sync";
    }
    IMAGE.alt = `Cover of ${options.title}`;
    if (isLocalAssetSource(options.src)) {
        IMAGE.crossOrigin = "anonymous";
    }
    IMAGE.addEventListener("error", listeners.onError);
    IMAGE.addEventListener("load", () => {
        listeners.onLoad(IMAGE);
    });
    IMAGE.src = options.src;
    return IMAGE;
}

/** Creates a cover that falls back to its landscape if the image fails to load. */
export function createCover(options: CoverOptions): HTMLElement {
    const COVER = document.createElement("span");
    COVER.className = "cover";
    if (options.src === "") {
        showTitle(COVER, options);
        return COVER;
    }
    const IMAGE = coverImage(options, {
        onError: () => {
            showTitle(COVER, options);
        },
        onLoad: (image) => {
            takeImageShape(COVER, image);
            const identity = options.artwork;
            if (identity !== undefined) {
                setTimeout(
                    () => rememberCoverImage(identity, options.src, image),
                    0,
                );
            }
        },
    });
    reserveImageShape(COVER, IMAGE);
    COVER.append(IMAGE);
    return COVER;
}

/**
 * Runs the callback once the cover has its final size: now if that is known, or
 * else when its image loads or fails. Aborting the signal forgets it.
 */
export function whenCoverSized(
    cover: HTMLElement,
    signal: AbortSignal,
    onSized: () => void,
): void {
    const IMAGE = cover.querySelector<HTMLImageElement>("img");
    if (IMAGE === null || reserveImageShape(cover, IMAGE)) {
        onSized();
        return;
    }
    const settle = (): void => {
        if (!signal.aborted) {
            onSized();
        }
    };
    IMAGE.addEventListener("load", settle, { once: true, signal });
    IMAGE.addEventListener("error", settle, { once: true, signal });
}
