/** Verifies that a cover arrives on Today's stage at its final size. */
import assert from "node:assert/strict";

import {
    layoutTest,
    measure,
    startMobileLayout,
} from "./helpers/mobile-layout-case.mjs";

const STAGE = new URL(
    "../dist/renderer/app/today/today-stage.js",
    import.meta.url,
).href;
const VIEWPORT = { width: 1440, height: 900 };
const SWITCH_PAUSES = { patient: 900, hurried: 40 };

/** Switches between books and records every size each cover was seen at. */
const WATCH_SWITCHES = `(async (pauseMs, seed) => {
        const { renderTodayStage } = await import('${STAGE}');
        const holder = document.querySelector('#todayStageCover');
        holder.replaceChildren();
        const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
        const seen = new Map();
        let most = 0;
        const look = () => {
            most = Math.max(most, holder.children.length);
            for (const cover of holder.children) {
                const title = cover.querySelector('img')?.alt ?? '';
                const entry = seen.get(cover) ?? { title, sizes: [] };
                const size = cover.offsetWidth + 'x' + cover.offsetHeight;
                if (!entry.sizes.includes(size)) entry.sizes.push(size);
                seen.set(cover, entry);
            }
        };
        const observer = new MutationObserver(look);
        observer.observe(holder, { childList: true });
        let watching = true;
        (async () => {
            while (watching) {
                look();
                await new Promise((resolve) => requestAnimationFrame(resolve));
            }
        })();
        const sizes = [[333, 410], [300, 300], [144, 180], [400, 600]];
        for (const [index, [width, height]] of sizes.entries()) {
            const title = 'Book ' + index;
            const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' +
                width + '" height="' + height + '"><!--' + seed + '--></svg>';
            renderTodayStage({
                book: {
                    artwork: { author: '', pagesTotal: 100, title },
                    author: '',
                    bookId: seed + index,
                    coverSrc: 'data:image/svg+xml,' + encodeURIComponent(svg),
                    title,
                },
                pagesTotal: 100,
            });
            await wait(pauseMs);
        }
        await wait(1200);
        watching = false;
        observer.disconnect();
        const left = [...holder.children].map((c) => c.querySelector('img')?.alt);
        return { covers: [...seen.values()], left, most };
    })`;

startMobileLayout();

for (const [PACE, PAUSE] of Object.entries(SWITCH_PAUSES)) {
    layoutTest(`a ${PACE} reader never sees a cover change size`, async () => {
        const RESULT = await measure(
            "today",
            VIEWPORT,
            `${WATCH_SWITCHES}(${PAUSE}, "${PACE}")`,
        );
        assert.ok(RESULT.covers.length > 0);
        for (const { sizes, title } of RESULT.covers) {
            assert.equal(sizes.length, 1, `${title}: ${sizes.join(", ")}`);
        }
        assert.deepEqual(RESULT.left, ["Cover of Book 3"]);
        assert.ok(RESULT.most <= 2, `${RESULT.most} covers at once`);
    });
}
