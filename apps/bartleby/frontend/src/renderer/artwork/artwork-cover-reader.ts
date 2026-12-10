/** Reads the colors of covers without holding up the page. */
import { isLocalAssetSource } from "../books/cover-source.ts";
import {
    coverPaletteKey,
    isCoverRead,
    rememberCoverImage,
    rememberCoverPalette,
} from "./artwork-cover-colors.ts";
import type { ArtworkIdentity } from "./artwork-seed.ts";
import { artworkWorker, supportsWorker } from "./artwork-thread.ts";

/** A book and the cover its landscape takes its colors from. */
export interface CoveredBook {
    readonly identity: ArtworkIdentity;
    readonly coverSource: string;
}

const READING = new Map<string, Promise<void>>();
let upcoming: readonly CoveredBook[] = [];
let isPreparing = false;

/** Whether the host lets a page see a cover's pixels. */
function isReadable(source: string): boolean {
    if (source === "") {
        return false;
    }
    const { origin, protocol } = new URL(source, document.baseURI);
    return (
        protocol === "data:" ||
        isLocalAssetSource(source) ||
        origin === new URL(document.baseURI).origin
    );
}

/** Whether a book's colors are settled, so its landscape can be drawn. */
export function hasSettledColors({
    coverSource,
    identity,
}: CoveredBook): boolean {
    return isCoverRead(identity, coverSource) || !isReadable(coverSource);
}

/** Resolves to false if the worker cannot read the cover. */
async function readInWorker(key: string, source: string): Promise<boolean> {
    const worker = await artworkWorker();
    const url = new URL(source, document.baseURI).href;
    const reading = await worker?.readCover(url);
    if (reading) {
        rememberCoverPalette(key, reading.palette);
    }
    return Boolean(reading);
}

async function readOnPage(
    identity: ArtworkIdentity,
    source: string,
): Promise<void> {
    const image = new Image();
    if (isLocalAssetSource(source)) {
        image.crossOrigin = "anonymous";
    }
    image.src = source;
    await image.decode();
    rememberCoverImage(identity, source, image);
}

async function read(
    key: string,
    identity: ArtworkIdentity,
    source: string,
): Promise<void> {
    try {
        if (!supportsWorker() || !(await readInWorker(key, source))) {
            await readOnPage(identity, source);
        }
    } catch {
        rememberCoverPalette(key, null);
    } finally {
        READING.delete(key);
    }
}

/** Reads a cover's colors, resolving once they are settled. */
export async function readCover(
    identity: ArtworkIdentity,
    source: string,
): Promise<void> {
    if (hasSettledColors({ coverSource: source, identity })) {
        return;
    }
    const key = coverPaletteKey(identity, source);
    const reading = READING.get(key) ?? read(key, identity, source);
    READING.set(key, reading);
    await reading;
}

async function prepareNext(): Promise<void> {
    const [book, ...rest] = upcoming;
    if (book === undefined) {
        return;
    }
    upcoming = rest;
    await readCover(book.identity, book.coverSource);
    await prepareNext();
}

/** Reads covers that may be shown next, one at a time, in place of any before. */
export async function prepareCovers(
    books: readonly CoveredBook[],
): Promise<void> {
    upcoming = books;
    if (isPreparing) {
        return;
    }
    isPreparing = true;
    try {
        await prepareNext();
    } finally {
        isPreparing = false;
    }
}
