/** A timer habit's control: its running time, Start / Stop, and the Keep / Discard question for long runs. */
import { discardTimer, toggleTimer } from "@oblomov/domain/app-state";
import { formatDuration, isLongSession } from "@oblomov/domain/timer";
import { button, h } from "../dom.ts";
import {
    amountDialog,
    at,
    commitProgress,
    type ControlInput,
} from "./amount.ts";
import { ask } from "./dialog.ts";

const MS_PER_MINUTE = 60_000;

/** Stops a running timer and logs it; a run over 3 hours asks whether to keep or discard it first. */
export function stopTimerOrAsk(input: ControlInput): void {
    const { ctx, habit } = input;
    const stop = () =>
        commitProgress(input, (s) =>
            toggleTimer(s, { ...at(input), now: Date.now() }),
        );
    const startedAt = ctx.store.current().timers[habit.id];
    if (startedAt === undefined || !isLongSession(startedAt, Date.now())) {
        stop();
        return;
    }
    ask(`${habit.name} ran for over 3 hours. Keep this time?`, [
        { label: "Keep", action: stop, className: "btn btn-primary" },
        {
            label: "Discard",
            action: () => ctx.store.commit((s) => discardTimer(s, habit.id)),
            className: "btn btn-quiet",
        },
    ]);
}

/** Shows a running timer's time so far: what was logged today plus this run. */
function showRunningTime(figure: HTMLElement): void {
    const startedAt = Number(figure.dataset.timerStart);
    const loggedMinutes = Number(figure.dataset.timerLogged);
    figure.textContent = formatDuration(
        loggedMinutes + (Date.now() - startedAt) / MS_PER_MINUTE,
    );
}

/** Redraws every running timer's time under `root`. */
export function tickTimers(root: ParentNode): void {
    for (const figure of root.querySelectorAll<HTMLElement>(
        "[data-timer-start]",
    )) {
        showRunningTime(figure);
    }
}

export function timerControl(input: ControlInput): HTMLElement {
    const { ctx, habit, day } = input;
    const state = ctx.store.current();
    const startedAt = state.timers[habit.id];
    const loggedMinutes = state.log[habit.id]?.[day]?.value ?? 0;
    const figure = button(
        formatDuration(loggedMinutes),
        () => amountDialog(input),
        "btn btn-figure",
    );
    const isRunning = startedAt !== undefined;
    if (isRunning) {
        figure.dataset.timerStart = String(startedAt);
        figure.dataset.timerLogged = String(loggedMinutes);
        showRunningTime(figure);
    }
    const toggle = button(
        isRunning ? "Stop" : "Start",
        () => {
            if (isRunning) {
                stopTimerOrAsk(input);
            } else {
                commitProgress(input, (s) =>
                    toggleTimer(s, { ...at(input), now: Date.now() }),
                );
            }
        },
        "btn btn-secondary",
    );
    toggle.setAttribute(
        "aria-label",
        `${isRunning ? "Stop" : "Start"} ${habit.name} timer`,
    );
    toggle.dataset.key = `timer-${habit.id}`;
    return h("div", { class: "habit-control" }, figure, toggle);
}
