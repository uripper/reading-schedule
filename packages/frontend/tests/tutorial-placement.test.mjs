/** The tour panel moves to wherever it covers the least of what the reader needs. */
import assert from "node:assert/strict";
import test from "node:test";

import { leastCoveringCorner } from "../dist/renderer/tutorial/tutorial-placement.js";

const BOTTOM_RIGHT = { bottom: 880, left: 820, right: 1240, top: 520 };
const BOTTOM_LEFT = { bottom: 880, left: 40, right: 460, top: 520 };
const TOP_RIGHT = { bottom: 440, left: 820, right: 1240, top: 80 };
const TOP_LEFT = { bottom: 440, left: 40, right: 460, top: 80 };
const PANELS = [
    { corner: "bottom-end", rect: BOTTOM_RIGHT },
    { corner: "bottom-start", rect: BOTTOM_LEFT },
    { corner: "top-end", rect: TOP_RIGHT },
    { corner: "top-start", rect: TOP_LEFT },
];

const NOTHING = { controls: [], focused: null, target: null };

function box([left, top, right, bottom]) {
    return { bottom, left, right, top };
}

test("the panel stays in its usual corner when nothing is under it", () => {
    assert.equal(leastCoveringCorner(PANELS, NOTHING), "bottom-end");
});

test("the panel moves off the control the step describes", () => {
    const COMPLETE_SESSION = box([1010, 620, 1220, 670]);
    assert.equal(
        leastCoveringCorner(PANELS, { ...NOTHING, target: COMPLETE_SESSION }),
        "bottom-start",
    );
});

test("the panel moves off the field being filled in", () => {
    const PAGES_FIELD = box([100, 660, 1180, 700]);
    assert.equal(
        leastCoveringCorner(PANELS, { ...NOTHING, focused: PAGES_FIELD }),
        "top-end",
    );
});

test("the panel goes where it hides the fewest controls", () => {
    const FIELDS = [
        box([900, 560, 1180, 600]),
        box([900, 620, 1180, 660]),
        box([100, 600, 300, 640]),
        box([900, 100, 1180, 140]),
    ];
    assert.equal(
        leastCoveringCorner(PANELS, { ...NOTHING, controls: FIELDS }),
        "top-start",
    );
});

test("the step's control and the focused field outweigh any number of others", () => {
    const TARGET = box([1100, 800, 1200, 840]);
    const FOCUSED = box([100, 800, 200, 840]);
    const MANY = Array.from({ length: 30 }, () => box([900, 100, 1180, 140]));
    assert.equal(
        leastCoveringCorner(PANELS, {
            controls: MANY,
            focused: FOCUSED,
            target: TARGET,
        }),
        "top-start",
    );
});

test("when every corner covers the target the usual corner is kept", () => {
    const WHOLE_SCREEN = box([0, 0, 1280, 900]);
    assert.equal(
        leastCoveringCorner(PANELS, { ...NOTHING, target: WHOLE_SCREEN }),
        "bottom-end",
    );
});

test("when every corner covers a tall control, the panel covers the least of it", () => {
    const PHONE_PANELS = [
        { corner: "bottom-end", rect: box([16, 240, 344, 560]) },
        { corner: "top-end", rect: box([16, 74, 344, 394]) },
    ];
    const PACE_SETTINGS = box([16, 74, 344, 339]);
    const CONTROLS_BELOW = [box([16, 450, 344, 500]), box([16, 510, 344, 550])];
    assert.equal(
        leastCoveringCorner(PHONE_PANELS, {
            controls: CONTROLS_BELOW,
            focused: null,
            target: PACE_SETTINGS,
        }),
        "bottom-end",
    );
});
