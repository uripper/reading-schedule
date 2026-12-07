/** Verifies the landscape shown when no book is selected. */
import assert from "node:assert/strict";
import test from "node:test";
import { planRelief } from "../dist/renderer/artwork/artwork-plan.js";

const AREA = { height: 420, step: 4, width: 510 };

test("a stage without a book shows the full terrain in Botanical", () => {
    const PLAN = planRelief(null, AREA);
    assert.equal(PLAN.palette.name, "Botanical");
    assert.ok(Math.max(...PLAN.grid.values) > 1.5);
});
