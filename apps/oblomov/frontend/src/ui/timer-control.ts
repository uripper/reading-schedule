/** A timer habit's control: its running time, Start / Stop, and the Keep / Discard question for long runs. */
import { discardTimer, toggleTimer } from "@oblomov/domain/app-state";
import { nextLevel } from "@oblomov/domain/progress";
import { formatDuration, isLongSession } from "@oblomov/domain/timer";
import { asOf } from "@oblomov/domain/versions";
import { button, h } from "../dom.ts";
import {
    amountDialog,
    at,
    commitProgress,
    type ControlInput,
} from "./amount.ts";
import { ask } from "./dialog.ts";
import { hasLadder, levelToggles, showsAmount } from "./level-view.ts";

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

/** Minutes logged today plus the current run. */
const runningTotal = (figure: HTMLElement): number =>
    Number(figure.dataset.timerLogged) +
    (Date.now() - Number(figure.dataset.timerStart)) / MS_PER_MINUTE;

/** A running timer's time so far, kept up to date by `tickTimers`. */
export function runningTime(
    startedAt: number,
    loggedMinutes: number,
): HTMLElement {
    const figure = h("span", {
        class: "running-time",
        "data-timer-start": String(startedAt),
        "data-timer-logged": String(loggedMinutes),
    });
    figure.textContent = formatDuration(runningTotal(figure));
    return figure;
}

/** Redraws every running timer's time under `root`; true once one passes its next level, so the screen redraws. */
export function tickTimers(root: ParentNode): boolean {
    let isLevelPassed = false;
    for (const figure of root.querySelectorAll<HTMLElement>(
        "[data-timer-start]",
    )) {
        const total = runningTotal(figure);
        figure.textContent = formatDuration(total);
        const next = Number(figure.dataset.timerNext);
        isLevelPassed ||= Number.isFinite(next) && total >= next;
    }
    return isLevelPassed;
}

/** Start, or Stop (which asks first after a very long run). */
function startStop(input: ControlInput, isRunning: boolean): HTMLButtonElement {
    const word = isRunning ? "Stop" : "Start";
    const toggle = button(
        word,
        () => {
            if (isRunning) {
                stopTimerOrAsk(input);
                return;
            }
            commitProgress(input, (s) =>
                toggleTimer(s, { ...at(input), now: Date.now() }),
            );
        },
        "btn btn-secondary",
    );
    toggle.setAttribute("aria-label", `${word} ${input.habit.name} timer`);
    toggle.dataset.key = `timer-${input.habit.id}`;
    return toggle;
}

/** The figure: minutes so far, ticking while running, and the target that ends the next level. */
function timeFigure(
    input: ControlInput,
    startedAt: number | undefined,
    logged: number,
): HTMLElement {
    const time =
        startedAt === undefined
            ? h("span", {}, formatDuration(logged))
            : runningTime(startedAt, logged);
    const total =
        startedAt === undefined
            ? logged
            : logged + (Date.now() - startedAt) / MS_PER_MINUTE;
    const habit = asOf(input.habit, input.day);
    const next = nextLevel(habit, { value: total });
    const target = habit.levels[next]?.target;
    if (startedAt !== undefined && target !== undefined) {
        time.dataset.timerNext = String(target);
    }
    // What to aim for: the next level's minutes, or the top one's once it's reached.
    const aim = target ?? habit.levels.at(-1)?.target ?? 0;
    const figure = button("", () => amountDialog(input), "btn btn-figure");
    figure.append(time, ` / ${aim} min`);
    figure.setAttribute("aria-label", `Type minutes for ${input.habit.name}`);
    return figure;
}

export function timerControl(input: ControlInput): HTMLElement {
    const { ctx, habit, day } = input;
    const state = ctx.store.current();
    const startedAt = state.timers[habit.id];
    const loggedMinutes = state.log[habit.id]?.[day]?.value ?? 0;
    const ladder = hasLadder(asOf(habit, day)) ? levelToggles(input) : [];
    const figure = timeFigure(input, startedAt, loggedMinutes);
    const toggle = startStop(input, startedAt !== undefined);
    return h(
        "div",
        { class: "habit-control" },
        ...(ladder.length
            ? [h("div", { class: "level-ladder" }, ...ladder)]
            : []),
        ...(showsAmount(input)
            ? [h("div", { class: "control-row" }, figure, toggle)]
            : []),
    );
}
