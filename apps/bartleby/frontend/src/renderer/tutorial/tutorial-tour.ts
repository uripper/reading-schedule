/** Steps a reader through the tour and remembers on this device once they finish or skip it. */
import type { TutorialStep } from "./tutorial-steps.ts";

const SEEN_KEY = "bartleby.tutorial-seen";
const SEEN_VALUE = "true";

/** Where a step sits in the tour, counted from 1. */
export interface TutorialPosition {
    number: number;
    total: number;
}

/** The screen and storage the tour runs on; the page's own unless testing. */
export interface TutorialHost {
    hide(this: void): void;
    show(this: void, step: TutorialStep, position: TutorialPosition): void;
    /** Throws when the browser blocks storage. */
    storage(this: void): Pick<Storage, "getItem" | "setItem">;
}

/** Controls for one tour. Next, Back, and Skip do nothing while it is closed. */
export interface TutorialTour {
    back(this: void): void;
    next(this: void): void;
    skip(this: void): void;
    start(this: void): void;
    startIfNew(this: void): void;
}

function hasSeen(host: TutorialHost): boolean {
    try {
        return host.storage().getItem(SEEN_KEY) === SEEN_VALUE;
    } catch {
        // Without storage the tour cannot have been seen here.
        return false;
    }
}

function markSeen(host: TutorialHost): void {
    try {
        host.storage().setItem(SEEN_KEY, SEEN_VALUE);
    } catch {
        // Without storage the tour opens again next launch; Skip still closes it now.
    }
}

/** The open step, or null while the tour is closed. */
interface TourState {
    current: number | null;
    readonly host: TutorialHost;
    readonly steps: readonly TutorialStep[];
}

function showAt(state: TourState, index: number): void {
    const STATE = state;
    const STEP = STATE.steps[index];
    if (STEP === undefined) {
        return;
    }
    STATE.current = index;
    STATE.host.show(STEP, { number: index + 1, total: STATE.steps.length });
}

function close(state: TourState): void {
    const STATE = state;
    if (STATE.current === null) {
        return;
    }
    STATE.current = null;
    markSeen(STATE.host);
    STATE.host.hide();
}

function next(state: TourState): void {
    if (state.current === null) {
        return;
    }
    if (state.current + 1 >= state.steps.length) {
        close(state);
        return;
    }
    showAt(state, state.current + 1);
}

function back(state: TourState): void {
    if (state.current !== null) {
        showAt(state, Math.max(0, state.current - 1));
    }
}

/**
 * Creates the tour.
 * @param steps - Steps in the order the reader sees them.
 * @param host - Where steps are shown and the finished flag is kept.
 * @returns Controls for the tour.
 */
export function createTutorialTour(
    steps: readonly TutorialStep[],
    host: TutorialHost,
): TutorialTour {
    const STATE: TourState = { current: null, host, steps };
    return {
        back: (): void => {
            back(STATE);
        },
        next: (): void => {
            next(STATE);
        },
        skip: (): void => {
            close(STATE);
        },
        start: (): void => {
            showAt(STATE, 0);
        },
        startIfNew: (): void => {
            if (!hasSeen(host)) {
                showAt(STATE, 0);
            }
        },
    };
}
