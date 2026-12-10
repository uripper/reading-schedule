/** Verifies that covers are whole, and no larger than their images allow. */
import assert from "node:assert/strict";

import {
    layoutTest,
    measure,
    startMobileLayout,
} from "./helpers/mobile-layout-case.mjs";

const VIEWPORTS = [
    { width: 390, height: 844 },
    { width: 1024, height: 768 },
    { width: 1440, height: 900 },
    { width: 3840, height: 2160 },
];
const IMAGES = [
    { height: 900, width: 600 },
    { height: 1600, width: 1200 },
    { height: 410, width: 333 },
    { height: 300, width: 300 },
    { height: 180, width: 144 },
];
const MAX = { height: 900, width: 600 };
const FLOOR_WIDTH = 240;
const SLACK = 1;

/** Measures the painted image of a cover shaped as the loaded image shapes it. */
function painted(selector, { height, width }) {
    const SVG = encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"/>`,
    );
    return `(async () => {
        const cover = document.querySelector('${selector}');
        cover.style.setProperty('--cover-ratio', ${width / height});
        cover.style.setProperty('--cover-natural-width', '${width}px');
        const image = new Image();
        image.src = "data:image/svg+xml,${SVG}";
        await image.decode();
        cover.replaceChildren(image);
        return {
            fit: getComputedStyle(image).objectFit,
            height: image.offsetHeight,
            width: image.offsetWidth,
        };
    })()`;
}

async function forEachCover(selector, check) {
    for (const VIEWPORT of VIEWPORTS) {
        for (const IMAGE of IMAGES) {
            // oxlint-disable-next-line no-await-in-loop -- One page, resized in turn.
            const BOX = await measure(
                "today",
                VIEWPORT,
                painted(selector, IMAGE),
            );
            check(BOX, IMAGE, JSON.stringify({ BOX, IMAGE, VIEWPORT }));
        }
    }
}

startMobileLayout();

layoutTest("the large cover keeps its shape and stays within its image", () =>
    forEachCover("#todayStageCover > .cover", (box, image, message) => {
        assert.ok(box.width > 0, message);
        assert.equal(box.fit, "contain", message);
        assert.ok(
            Math.abs(box.width - (box.height * image.width) / image.height) <=
                2 * SLACK,
            message,
        );
        assert.ok(box.height <= MAX.height + SLACK, message);
        assert.ok(
            box.width <=
                Math.min(MAX.width, Math.max(image.width, FLOOR_WIDTH)) + SLACK,
            message,
        );
    }),
);

layoutTest("covers in the day's list are whole and never enlarged", () =>
    forEachCover(".itinerary-item > .cover", (box, _image, message) => {
        assert.ok(box.width > 0, message);
        assert.equal(box.fit, "scale-down", message);
    }),
);
