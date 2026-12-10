/** Picks the screen corner where the tour panel hides the least of what the reader needs. */

/** Corners the panel can sit in, in order of preference. */
export const TUTORIAL_CORNERS = [
    "bottom-end",
    "bottom-start",
    "top-end",
    "top-start",
] as const;

export type TutorialCorner = (typeof TUTORIAL_CORNERS)[number];

/** The edges of a box on screen, in CSS pixels. */
export interface ScreenBox {
    bottom: number;
    left: number;
    right: number;
    top: number;
}

/** Where the panel would be in one corner. */
export interface CornerPlacement {
    corner: TutorialCorner;
    rect: ScreenBox;
}

/** What the panel should keep clear of, most important first. */
export interface TutorialObstacles {
    /** Every other control on screen the reader might use. */
    controls: readonly ScreenBox[];
    /** The control the reader is using, or null when focus is elsewhere. */
    focused: ScreenBox | null;
    /** The control the step describes, or null for a step about a whole screen. */
    target: ScreenBox | null;
}

/** Hiding the step's control is worse than hiding any number of others. */
const TARGET_COST = 1_000_000;
/** Hiding the field in use is worse than hiding any number of unused ones. */
const FOCUSED_COST = 1000;
const CONTROL_COST = 1;

/** Whether two boxes share any area. */
export function boxesOverlap(first: ScreenBox, second: ScreenBox): boolean {
    return (
        first.left < second.right &&
        second.left < first.right &&
        first.top < second.bottom &&
        second.top < first.bottom
    );
}

/** How much of `box` lies under `panel`, from 0 to 1. */
function coveredShare(panel: ScreenBox, box: ScreenBox): number {
    const WIDTH = box.right - box.left;
    const HEIGHT = box.bottom - box.top;
    if (WIDTH <= 0 || HEIGHT <= 0) {
        return 0;
    }
    const COVERED_WIDTH =
        Math.min(panel.right, box.right) - Math.max(panel.left, box.left);
    const COVERED_HEIGHT =
        Math.min(panel.bottom, box.bottom) - Math.max(panel.top, box.top);
    return (
        (Math.max(0, COVERED_WIDTH) * Math.max(0, COVERED_HEIGHT)) /
        (WIDTH * HEIGHT)
    );
}

function cost(panel: ScreenBox, obstacles: TutorialObstacles): number {
    const { controls: CONTROLS, focused: FOCUSED, target: TARGET } = obstacles;
    let total = CONTROLS.filter((control) =>
        boxesOverlap(panel, control),
    ).length;
    total *= CONTROL_COST;
    if (FOCUSED !== null && boxesOverlap(panel, FOCUSED)) {
        total += FOCUSED_COST;
    }
    if (TARGET !== null && boxesOverlap(panel, TARGET)) {
        // Any cover outweighs the rest; past that, covering less of it is better.
        total += TARGET_COST * (1 + coveredShare(panel, TARGET));
    }
    return total;
}

/**
 * Chooses the corner that hides the least.
 * @param placements - The panel's box in each corner, most preferred first.
 * @param obstacles - What the panel should keep clear of.
 * @returns The cheapest corner; ties go to the more preferred one.
 */
export function leastCoveringCorner(
    placements: readonly CornerPlacement[],
    obstacles: TutorialObstacles,
): TutorialCorner {
    let best: TutorialCorner = placements[0]?.corner ?? TUTORIAL_CORNERS[0];
    let bestCost = Number.POSITIVE_INFINITY;
    for (const PLACEMENT of placements) {
        const COST = cost(PLACEMENT.rect, obstacles);
        if (COST < bestCost) {
            best = PLACEMENT.corner;
            bestCost = COST;
        }
    }
    return best;
}
