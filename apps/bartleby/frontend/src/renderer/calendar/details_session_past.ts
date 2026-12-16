/** Renders Schedule cards for past sessions. */
import type {
    CalendarRowWithFinish,
    DetailInteractionHandlers,
} from "../../types/types.ts";
import { minutesFormForSession } from "./details_minutes_form.ts";
import { sessionMetric } from "./details_session_metrics.ts";
import {
    baseSessionItem,
    markSessionDone,
    sessionCompletionButton,
} from "./details_session_shared.ts";
import { sessionKeyFor } from "./utils.ts";

/** Shows past duration and completion without estimating historical progress. */
export function buildPastSessionItem(
    row: CalendarRowWithFinish,
    interactionHandlers: DetailInteractionHandlers,
    rerenderDetails: () => void,
): HTMLElement {
    const BOOK = interactionHandlers.getBookById(row.book_id);
    const ARGS = { row, interactionHandlers, rerenderDetails };
    const ITEM = baseSessionItem(ARGS, BOOK);
    const COMPLETED = interactionHandlers.isSessionCompleted(
        sessionKeyFor(row),
    );
    ITEM.append(minutesFormForSession(ARGS));
    if (COMPLETED) {
        markSessionDone(ITEM);
    } else {
        ITEM.append(sessionMetric("Status", "Not completed"));
    }
    ITEM.append(sessionCompletionButton(ARGS, COMPLETED));
    return ITEM;
}
