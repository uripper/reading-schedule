/**
 * Binds Today carousel controls to shared schedule and progress mutations.
 */
import { logError } from "../../../types/logger.ts";
import type { CalendarHandlers } from "../../../types/types.ts";
import { confirmRemoveSession } from "../../calendar/remove-session-confirm.ts";
import { el } from "../../dom.ts";
import {
    buildProgressUpdatePayload,
    parseMinutesInput,
} from "./today_carousel_actions.ts";
import type { TodayCarouselActiveItem } from "./today_carousel_model.ts";
import {
    clearTodayCarouselRowState,
    closeMinutesEditor,
    minutesEditor,
    openMinutesEditor,
    pinRowKey,
} from "./today_carousel_state.ts";

/**
 * Schedule and progress callbacks exposed to the Today carousel UI.
 */
export interface TodayCarouselActionBindings {
    listSessionBooks: CalendarHandlers["listSessionBooks"];
    onManualSessionAdded: CalendarHandlers["onManualSessionAdded"];
    onSessionCompletionChanged: CalendarHandlers["onSessionCompletionChanged"];
    onSessionMinutesUpdated: CalendarHandlers["onSessionMinutesUpdated"];
    onSessionProgressUpdated: CalendarHandlers["onSessionProgressUpdated"];
    onSessionRemoved: CalendarHandlers["onSessionRemoved"];
    rerender(this: void): void;
    setStatus(message: string, isError?: boolean): void;
}

interface RemoveActiveSessionOptions {
    active: TodayCarouselActiveItem;
    bindings: TodayCarouselActionBindings;
}

interface MinutesEditorOptions {
    active: TodayCarouselActiveItem;
    bindings: TodayCarouselActionBindings | null;
    onUiRerender(): void;
}

interface ToggleButtonOptions {
    active: TodayCarouselActiveItem;
    bindings: TodayCarouselActionBindings | null;
}

function saveMinutesUpdate(
    options: MinutesEditorOptions,
    minutesText: string,
): void {
    const PARSED = parseMinutesInput(minutesText);
    if (PARSED.minutes === null) {
        options.bindings?.setStatus(PARSED.error, true);
        return;
    }
    const BINDINGS = options.bindings;
    if (BINDINGS === null) {
        return;
    }
    if (PARSED.minutes === options.active.row.minutes) {
        closeMinutesEditor();
        BINDINGS.rerender();
        return;
    }
    const APPLIED = BINDINGS.onSessionMinutesUpdated({
        minutes: PARSED.minutes,
        row: options.active.row.row,
    });
    if (!APPLIED) {
        return;
    }
    pinRowKey(options.active.book.bookId, options.active.row.rowKey);
    closeMinutesEditor();
    BINDINGS.rerender();
}

/** Drops unsaved minutes and shows the planned ones again. */
function discardMinutesDraft(options: MinutesEditorOptions): void {
    closeMinutesEditor();
    options.onUiRerender();
}

/** Saves minutes still being edited when the reader moves on. */
function saveMinutesOnBlur(
    input: HTMLInputElement,
    options: MinutesEditorOptions,
): void {
    const ROW_KEY = options.active.row.rowKey;
    if (minutesEditor()?.rowKey !== ROW_KEY) {
        return;
    }
    saveMinutesUpdate(options, input.value);
    if (minutesEditor()?.rowKey === ROW_KEY) {
        discardMinutesDraft(options);
    }
}

/**
 * Binds the planned-minutes field to the current active session: Enter or
 * leaving the field saves, Escape restores the planned minutes.
 * @param options - Active row context and mutation callbacks.
 */
export function bindMinutesEditor(options: MinutesEditorOptions): void {
    const INPUT = el<HTMLInputElement>("todayMinutesInput");
    INPUT.oninput = () => {
        openMinutesEditor(options.active.row.rowKey, INPUT.value);
    };
    INPUT.onblur = () => {
        saveMinutesOnBlur(INPUT, options);
    };
    INPUT.onkeydown = (event) => {
        if (event.key === "Enter") {
            event.preventDefault();
            saveMinutesUpdate(options, INPUT.value);
            return;
        }
        if (event.key === "Escape") {
            event.preventDefault();
            discardMinutesDraft(options);
        }
    };
}

function progressUpdateDraft(): { pagesText: string; percentText: string } {
    return {
        pagesText: el<HTMLInputElement>("todayPagesInput").value,
        percentText: el<HTMLInputElement>("todayPercentInput").value,
    };
}

function hasProgressChange(payload: {
    pagesRead?: number | null;
    progressPercent?: number | null;
}): boolean {
    return (
        payload.pagesRead !== undefined || payload.progressPercent !== undefined
    );
}

function progressPayloadResult(options: ToggleButtonOptions) {
    return buildProgressUpdatePayload({
        bookId: options.active.book.bookId,
        currentPagesRead: options.active.pagesRead,
        currentPagesTotal: options.active.pagesTotal,
        currentPercent: options.active.progressPercent,
        draft: progressUpdateDraft(),
        row: options.active.row.row,
    });
}

function applyProgressChanges(
    bindings: TodayCarouselActionBindings,
    payload: {
        pagesRead?: number | null;
        progressPercent?: number | null;
        row: TodayCarouselActiveItem["row"]["row"];
        bookId: string;
    },
): boolean {
    if (!hasProgressChange(payload)) {
        return true;
    }
    const UPDATED = bindings.onSessionProgressUpdated(payload);
    return UPDATED !== null;
}

function completeActiveSession(
    options: ToggleButtonOptions,
    bindings: TodayCarouselActionBindings,
): void {
    const PAYLOAD_RESULT = progressPayloadResult(options);
    if (!PAYLOAD_RESULT.valid) {
        bindings.setStatus(PAYLOAD_RESULT.error, true);
        return;
    }
    if (!applyProgressChanges(bindings, PAYLOAD_RESULT.payload)) {
        return;
    }
    bindings.onSessionCompletionChanged({
        completed: true,
        row: options.active.row.row,
        sessionKey: options.active.row.rowKey,
    });
    closeMinutesEditor();
    bindings.rerender();
}

function uncompleteActiveSession(
    options: ToggleButtonOptions,
    bindings: TodayCarouselActionBindings,
): void {
    closeMinutesEditor();
    bindings.onSessionCompletionChanged({
        completed: false,
        row: options.active.row.row,
        sessionKey: options.active.row.rowKey,
    });
    bindings.rerender();
}

/**
 * Binds the Today completion/log button for the active session row.
 * @param options - Active row context and mutation callbacks.
 */
export function bindToggleButton(options: ToggleButtonOptions): void {
    const BUTTON = el<HTMLButtonElement>("todayLogSessionBtn");
    BUTTON.onclick = () => {
        const BINDINGS = options.bindings;
        if (BINDINGS === null) {
            return;
        }
        pinRowKey(options.active.book.bookId, options.active.row.rowKey);
        if (options.active.row.completed) {
            uncompleteActiveSession(options, BINDINGS);
            return;
        }
        completeActiveSession(options, BINDINGS);
    };
}

/**
 * Binds the Today remove-session button for the active session row.
 * @param options - Active row context and mutation callbacks.
 */
export function bindRemoveButton(options: {
    active: TodayCarouselActiveItem;
    bindings: TodayCarouselActionBindings | null;
}): void {
    const BUTTON = el<HTMLButtonElement>("todayRemoveSessionBtn");
    BUTTON.onclick = () => {
        if (options.bindings === null) {
            return;
        }
        const BINDINGS = options.bindings;
        confirmRemoveSession(options.active.row.row)
            .then((confirmed) => {
                if (!confirmed) {
                    return;
                }
                removeActiveSession({
                    active: options.active,
                    bindings: BINDINGS,
                });
            })
            .catch(reportRemoveSessionConfirmError);
    };
}

function removeActiveSession(options: RemoveActiveSessionOptions): void {
    const REMOVED = options.bindings.onSessionRemoved({
        row: options.active.row.row,
    });
    if (!REMOVED) {
        return;
    }
    clearTodayCarouselRowState(
        options.active.book.bookId,
        options.active.row.rowKey,
    );
    options.bindings.rerender();
}

function reportRemoveSessionConfirmError(error: unknown): void {
    logError("Could not confirm Today session removal.", error);
}
