import assert from "node:assert/strict";
import test from "node:test";

import { finishCountLabel } from "../dist/renderer/stats/timeline.js";

test("finishCountLabel uses singular and plural wording", () => {
    assert.equal(finishCountLabel(1), "1 finish");
    assert.equal(finishCountLabel(2), "2 finishes");
});
