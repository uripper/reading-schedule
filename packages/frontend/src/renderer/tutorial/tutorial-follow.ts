/**
 * Keeps the tour panel usable and out of the way while the reader works.
 *
 * An open modal dialog makes everything outside it inert, even what is drawn
 * above it, so the panel moves inside the topmost modal while one is open and
 * back to the page after. It then takes the corner that hides the least, and
 * moves again when focus, scrolling, the window size, or the open dialogs change.
 */
import {
    TUTORIAL_CORNERS,
    boxesOverlap,
    leastCoveringCorner,
} from "./tutorial-placement.ts";
import type { ScreenBox, TutorialObstacles } from "./tutorial-placement.ts";

const TUCKED_CLASS = "is-tucked";
const CONTROL_SELECTOR = [
    "a[href]",
    "button",
    "input:not([type='hidden'])",
    "select",
    "textarea",
    "summary",
    "[tabindex]:not([tabindex='-1'])",
].join(",");

/** The topmost open modal dialog, or null when none is open. */
function topModal(panel: HTMLElement): HTMLDialogElement | null {
    const MODALS = [
        ...document.querySelectorAll<HTMLDialogElement>("dialog:modal"),
    ].filter((dialog) => dialog !== panel);
    return MODALS.at(-1) ?? null;
}

function isOnScreen(box: DOMRect): boolean {
    return (
        box.width > 0 &&
        box.height > 0 &&
        box.bottom > 0 &&
        box.right > 0 &&
        box.top < globalThis.innerHeight &&
        box.left < globalThis.innerWidth
    );
}

function visibleBox(element: Element | null): ScreenBox | null {
    if (element === null) {
        return null;
    }
    const BOX = element.getBoundingClientRect();
    if (!isOnScreen(BOX)) {
        return null;
    }
    return BOX;
}

/** The step's control, unless a dialog covers it and the reader cannot see it. */
function targetBox(root: Element, targetId: string | null): ScreenBox | null {
    const TARGET = targetId === null ? null : document.getElementById(targetId);
    if (TARGET === null || !root.contains(TARGET)) {
        return null;
    }
    return visibleBox(TARGET);
}

function obstacles(
    panel: HTMLElement,
    targetId: string | null,
): TutorialObstacles {
    const ROOT = topModal(panel) ?? document.body;
    const CONTROLS = [...ROOT.querySelectorAll(CONTROL_SELECTOR)]
        .filter((control) => !panel.contains(control))
        .map(visibleBox)
        .filter((box) => box !== null);
    const FOCUSED = document.activeElement;
    const IS_READER_FOCUS =
        FOCUSED !== null &&
        FOCUSED !== document.body &&
        !panel.contains(FOCUSED);
    return {
        controls: CONTROLS,
        focused: IS_READER_FOCUS ? visibleBox(FOCUSED) : null,
        target: targetBox(ROOT, targetId),
    };
}

/** Moves the panel into the topmost modal, or back to the page, keeping focus where it was. */
function keepAboveDialogs(panel: HTMLElement): void {
    const HOME = topModal(panel) ?? document.body;
    if (panel.parentElement === HOME) {
        return;
    }
    const FOCUSED = document.activeElement;
    const HAD_FOCUS = FOCUSED instanceof HTMLElement && panel.contains(FOCUSED);
    HOME.append(panel);
    if (HAD_FOCUS) {
        FOCUSED.focus();
    }
}

/** Tries the panel in each corner and keeps the one that hides the least. */
function placePanel(panel: HTMLElement, targetId: string | null): void {
    const PANEL = panel;
    PANEL.classList.remove(TUCKED_CLASS);
    const PLACEMENTS = TUTORIAL_CORNERS.map((corner) => {
        PANEL.dataset.corner = corner;
        return { corner, rect: PANEL.getBoundingClientRect() };
    });
    const BEST = leastCoveringCorner(PLACEMENTS, obstacles(PANEL, targetId));
    const TRIES = [
        BEST,
        ...TUTORIAL_CORNERS.filter((corner) => corner !== BEST),
    ];
    const CLEAR = TRIES.find((corner) => {
        PANEL.dataset.corner = corner;
        return revealFocused(PANEL);
    });
    if (CLEAR === undefined) {
        // No corner and no scrolling clears the field: step aside until the reader moves on.
        PANEL.dataset.corner = BEST;
        PANEL.classList.add(TUCKED_CLASS);
    }
}

/**
 * Scrolls the field in use clear of the panel where it can, as on a phone,
 * where the panel spans the screen and a field can sit mid-way.
 * @returns Whether the field in use, if any, ends up clear of the panel.
 */
function revealFocused(panel: HTMLElement): boolean {
    const FOCUSED = document.activeElement;
    if (!(FOCUSED instanceof HTMLElement) || panel.contains(FOCUSED)) {
        return true;
    }
    const PANEL_BOX = panel.getBoundingClientRect();
    const FIELD_BOX = visibleBox(FOCUSED);
    if (FIELD_BOX === null || !boxesOverlap(PANEL_BOX, FIELD_BOX)) {
        return true;
    }
    const IS_PANEL_ON_TOP = panel.dataset.corner?.startsWith("top") ?? false;
    if (IS_PANEL_ON_TOP) {
        FOCUSED.style.scrollMarginTop = `${PANEL_BOX.bottom}px`;
    } else {
        const BELOW_PANEL_TOP_PX = globalThis.innerHeight - PANEL_BOX.top;
        FOCUSED.style.scrollMarginBottom = `${BELOW_PANEL_TOP_PX}px`;
    }
    FOCUSED.scrollIntoView({ block: "nearest" });
    FOCUSED.style.removeProperty("scroll-margin-top");
    FOCUSED.style.removeProperty("scroll-margin-bottom");
    const FIELD_AFTER = visibleBox(FOCUSED);
    return FIELD_AFTER === null || !boxesOverlap(PANEL_BOX, FIELD_AFTER);
}

/** Calls `onChange` when a dialog opens or closes, focus moves, or the view scrolls or resizes. */
function watchPage(onChange: () => void): void {
    new MutationObserver(onChange).observe(document.body, {
        attributeFilter: ["open"],
        subtree: true,
    });
    document.addEventListener("focusin", onChange);
    document.addEventListener("scroll", onChange, {
        capture: true,
        passive: true,
    });
    globalThis.addEventListener("resize", onChange);
}

/** Controls for keeping the panel out of the way. */
export interface TutorialFollow {
    /** Re-places the panel now, for a new step. */
    update(this: void, targetId: string | null): void;
}

/**
 * Starts keeping the panel above dialogs and away from what the reader uses.
 * @param panel - The open-or-closed tour panel.
 * @returns A way to re-place the panel when the step changes.
 */
export function followPage(panel: HTMLDialogElement): TutorialFollow {
    let targetId: string | null = null;
    let isQueued = false;

    function update(): void {
        isQueued = false;
        if (!panel.open) {
            return;
        }
        keepAboveDialogs(panel);
        placePanel(panel, targetId);
    }

    function queueUpdate(): void {
        if (!isQueued) {
            isQueued = true;
            requestAnimationFrame(update);
        }
    }

    watchPage(queueUpdate);
    return {
        update: (nextTargetId): void => {
            targetId = nextTargetId;
            update();
        },
    };
}
