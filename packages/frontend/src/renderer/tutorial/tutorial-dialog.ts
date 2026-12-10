/**
 * Shows the tour in a panel that leaves the app usable, opening each step's
 * screen and outlining the control it describes.
 */
import { bindDialogFocus } from "../accessibility/a11y.ts";
import { el } from "../dom.ts";
import { activateTab } from "../tabs.ts";
import { followPage } from "./tutorial-follow.ts";
import type { TutorialFollow } from "./tutorial-follow.ts";
import { TUTORIAL_STEPS } from "./tutorial-steps.ts";
import type { TutorialPlace, TutorialStep } from "./tutorial-steps.ts";
import { createTutorialTour } from "./tutorial-tour.ts";
import type {
    TutorialHost,
    TutorialPosition,
    TutorialTour,
} from "./tutorial-tour.ts";

const TARGET_CLASS = "is-tutorial-target";
const NEXT_LABEL = "Next";
const FINISH_LABEL = "Finish";

interface TutorialRefs {
    back: HTMLButtonElement;
    body: HTMLElement;
    dialog: HTMLDialogElement;
    next: HTMLButtonElement;
    progress: HTMLElement;
    skip: HTMLButtonElement;
    title: HTMLElement;
}

function tutorialRefs(): TutorialRefs {
    return {
        back: el<HTMLButtonElement>("tutorialBackBtn"),
        body: el<HTMLElement>("tutorialBody"),
        dialog: el<HTMLDialogElement>("tutorialDialog"),
        next: el<HTMLButtonElement>("tutorialNextBtn"),
        progress: el<HTMLElement>("tutorialProgress"),
        skip: el<HTMLButtonElement>("tutorialSkipBtn"),
        title: el<HTMLElement>("tutorialTitle"),
    };
}

function openPlace(place: TutorialPlace): void {
    activateTab(place.screen);
    if (place.screen !== "settings") {
        return;
    }
    document
        .querySelector<HTMLElement>(
            `[data-settings-section-target="${place.section}"]`,
        )
        ?.click();
}

function clearHighlight(): void {
    for (const TARGET of document.querySelectorAll(`.${TARGET_CLASS}`)) {
        TARGET.classList.remove(TARGET_CLASS);
    }
}

function highlight(targetId: string | null): void {
    clearHighlight();
    if (targetId === null) {
        return;
    }
    const TARGET = document.getElementById(targetId);
    TARGET?.classList.add(TARGET_CLASS);
    TARGET?.scrollIntoView({ block: "nearest" });
}

function renderStep(
    refs: TutorialRefs,
    step: TutorialStep,
    position: TutorialPosition,
): void {
    const REFS = refs;
    REFS.title.textContent = step.title;
    REFS.progress.textContent = `Step ${position.number} of ${position.total}`;
    REFS.body.replaceChildren(
        ...step.paragraphs.map((text) => {
            const PARAGRAPH = document.createElement("p");
            PARAGRAPH.textContent = text;
            return PARAGRAPH;
        }),
    );
    REFS.body.scrollTop = 0;
    REFS.back.disabled = position.number === 1;
    if (position.number === position.total) {
        REFS.next.textContent = FINISH_LABEL;
    } else {
        REFS.next.textContent = NEXT_LABEL;
    }
}

type DialogFocus = ReturnType<typeof bindDialogFocus>;

/** Opens the panel without a scrim so the screen behind stays usable. */
function pageHost(
    refs: TutorialRefs,
    focus: DialogFocus,
    follow: TutorialFollow,
): TutorialHost {
    return {
        hide: (): void => {
            clearHighlight();
            focus.closeAndReturnFocus();
        },
        show: (step, position): void => {
            openPlace(step.place);
            renderStep(refs, step, position);
            if (!refs.dialog.open) {
                focus.rememberOpener();
                refs.dialog.show();
                focus.focusInitialTarget();
            }
            highlight(step.targetId);
            follow.update(step.targetId);
        },
        storage: () => globalThis.localStorage,
    };
}

function bindControls(refs: TutorialRefs, tour: TutorialTour): void {
    const REFS = refs;
    REFS.next.onclick = tour.next;
    REFS.back.onclick = tour.back;
    REFS.skip.onclick = tour.skip;
    REFS.dialog.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            event.preventDefault();
            tour.skip();
        }
    });
    el<HTMLButtonElement>("helpTutorialBtn").onclick = (): void => {
        el<HTMLButtonElement>("closeHelpBtn").click();
        tour.start();
    };
}

/**
 * Binds the tour panel and the Help button that replays it.
 * @returns Controls for the tour.
 */
export function bindTutorial(): TutorialTour {
    const REFS = tutorialRefs();
    const FOCUS = bindDialogFocus(REFS.dialog, {
        initialFocusSelector: "#tutorialNextBtn",
    });
    const TOUR = createTutorialTour(
        TUTORIAL_STEPS,
        pageHost(REFS, FOCUS, followPage(REFS.dialog)),
    );
    bindControls(REFS, TOUR);
    return TOUR;
}
