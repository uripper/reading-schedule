import assert from "node:assert/strict";
import test from "node:test";

import { monthBars } from "../dist/renderer/stats/month-bars.js";

test("bar heights are proportional to their counts", () => {
    const heights = monthBars([1, 2, 4, 3], [1, 2, 4, 3]).map(
        ({ share }) => share,
    );

    assert.deepEqual(heights, [0.25, 0.5, 1, 0.75]);
});

test("the busiest month fills the chart", () => {
    assert.equal(monthBars([0, 1], [0, 0])[1].share, 1);
    assert.equal(monthBars([3, 137], [3, 137])[1].share, 1);
});

test("a month without finishes has no bar", () => {
    const [empty] = monthBars([0, 5], [0, 5]);

    assert.deepEqual(empty, { count: 0, finished: 0, projected: 0, share: 0 });
});

test("a year without finishes has no bars", () => {
    assert.ok(monthBars([0, 0], [0, 0]).every(({ share }) => share === 0));
});

test("a bar splits into finished and projected books", () => {
    const [mixed, done, planned] = monthBars([5, 2, 1], [2, 2, 0]);

    assert.deepEqual([mixed.finished, mixed.projected], [2, 3]);
    assert.deepEqual([done.finished, done.projected], [2, 0]);
    assert.deepEqual([planned.finished, planned.projected], [0, 1]);
});
