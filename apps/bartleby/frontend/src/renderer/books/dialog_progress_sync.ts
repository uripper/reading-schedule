/** Keeps the book dialog's progress fields, unit selector, and meter in sync. */
import type { BookFormRefs } from "../../types/types.ts";
import { syncProgressAndPages } from "../book_lookup/helpers.ts";
import { el } from "../dom.ts";
import { syncFinishedAtField } from "./form-state.ts";
import {
    BOOK_STATUS_IN_PROGRESS,
    BOOK_STATUS_TO_READ,
} from "./status_catalog.ts";

const COMPLETE_PERCENT = 100;
const UNSTARTED_PROGRESS = "0";

/** Switches the displayed field while preserving both input values. */
export function showBookProgressUnit(showPages: boolean): void {
    el("bookPagesReadField").hidden = !showPages;
    el("bookProgressPercentField").hidden = showPages;
    el("bookProgressPagesBtn").setAttribute("aria-pressed", String(showPages));
    el("bookProgressPercentBtn").setAttribute(
        "aria-pressed",
        String(!showPages),
    );
}

/** Updates the readout after user input or a programmatic form fill. */
export function renderBookDialogProgress(refs: BookFormRefs): void {
    const METER = el<HTMLProgressElement>("bookProgressMeter");
    const READOUT = el("bookProgressValue");
    const VALUE = refs.progressInput.value;
    METER.hidden = VALUE === "";
    METER.value = Number(VALUE);
    READOUT.textContent = "—";
    if (VALUE !== "") {
        READOUT.textContent = `${METER.value}%`;
    }
}

/** Starts in pages mode for page-based books and percent mode otherwise. */
export function resetBookDialogProgress(refs: BookFormRefs): void {
    showBookProgressUnit(Number(refs.pagesTotalInput.value) > 0);
    renderBookDialogProgress(refs);
}

/** Chooses the input that should stay fixed when the total changes. */
function totalChangeSource(refs: BookFormRefs): "pages" | "progress" {
    if (refs.form.classList.contains("is-bulk-book-form")) {
        return "pages";
    }
    if (el("bookProgressPercentBtn").getAttribute("aria-pressed") === "true") {
        return "progress";
    }
    return "pages";
}

function isUnfinishedStatus(status: string): boolean {
    return status === BOOK_STATUS_TO_READ || status === BOOK_STATUS_IN_PROGRESS;
}

function startOver(refs: BookFormRefs): void {
    const { pagesReadInput, progressInput } = refs;
    progressInput.value = UNSTARTED_PROGRESS;
    pagesReadInput.value = UNSTARTED_PROGRESS;
    renderBookDialogProgress(refs);
}

/** Starts a finished book over, since full progress would mark it Read again. */
function startOverWhenUnfinished(refs: BookFormRefs): void {
    const { progressInput, statusSelectInput } = refs;
    if (!isUnfinishedStatus(statusSelectInput.value)) {
        return;
    }
    if (Number(progressInput.value) < COMPLETE_PERCENT) {
        return;
    }
    startOver(refs);
}

/** Puts a read book back in To Read, moving focus off the button it hides. */
function readAgain(refs: BookFormRefs): void {
    const { statusSelectInput } = refs;
    statusSelectInput.value = BOOK_STATUS_TO_READ;
    syncFinishedAtField(refs);
    startOver(refs);
    statusSelectInput.focus();
}

/** Wires progress editing and status-dependent finish dates. */
export function bindBookDialogProgressSync(refs: BookFormRefs): void {
    refs.pagesTotalInput.addEventListener("input", () => {
        syncProgressAndPages(refs, totalChangeSource(refs));
        renderBookDialogProgress(refs);
    });
    refs.pagesReadInput.addEventListener("input", () => {
        syncProgressAndPages(refs, "pages");
        renderBookDialogProgress(refs);
    });
    refs.progressInput.addEventListener("input", () => {
        syncProgressAndPages(refs, "progress");
        renderBookDialogProgress(refs);
    });
    el("bookProgressPagesBtn").addEventListener("click", () => {
        showBookProgressUnit(true);
    });
    el("bookProgressPercentBtn").addEventListener("click", () => {
        showBookProgressUnit(false);
    });
    refs.statusSelectInput.addEventListener("change", () => {
        syncFinishedAtField(refs);
        startOverWhenUnfinished(refs);
    });
    refs.readAgainBtn.addEventListener("click", () => {
        readAgain(refs);
    });
}
