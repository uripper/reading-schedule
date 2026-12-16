/**
 * How far a habit got on a day through its levels, shown one step at a time (`shownLevels`): a labelled
 * toggle for each ticked level in view, the tiny version included.
 */
import { check } from "@oblomov/domain/app-state";
import { isMixed, levelKind } from "@oblomov/domain/levels";
import { levelReached, shownLevels } from "@oblomov/domain/progress";
import type { Entry, Habit } from "@oblomov/domain/types";
import { asOf } from "@oblomov/domain/versions";
import { button, h } from "../dom.ts";
import { at, commitProgress, type ControlInput } from "./amount.ts";

/** Whether the habit's ticked levels are shown as a row of labelled toggles instead of one checkbox. */
export const hasLadder = (habit: Habit): boolean =>
    (habit.kind === "check" && habit.levels.length > 1) || isMixed(habit);

/** The highest ticked level: for a check habit, the level reached; for a mixed one, the level ticked off. */
function tickedLevel(habit: Habit, entry: Entry | undefined): number {
    return habit.kind === "check"
        ? levelReached(habit, entry)
        : (entry?.level ?? -1);
}

/** Tapping the highest ticked level steps back one; tapping the tiny version then unticks the day. */
const levelAfterTap = (ticked: number, index: number): number | null => {
    if (index !== ticked) {
        return index;
    }
    return index === 0 ? null : index - 1;
};

function toggleWords(label: string, index: number, isTicked: boolean): string {
    if (index > 0) {
        return label;
    }
    return isTicked ? "Undo" : "Done";
}

export function levelToggles(input: ControlInput): HTMLButtonElement[] {
    const { ctx, day } = input;
    const habit = asOf(input.habit, day);
    const entry = ctx.store.current().log[habit.id]?.[day];
    const ticked = tickedLevel(habit, entry);
    const shown = new Set(shownLevels(habit, entry));
    return habit.levels.flatMap((level, index) => {
        if (levelKind(habit, index) !== "check" || !shown.has(index)) {
            return [];
        }
        const isTicked = ticked >= index;
        const toggle = button(
            toggleWords(level.label, index, isTicked),
            () =>
                commitProgress(input, (s) =>
                    check(s, {
                        ...at(input),
                        level: levelAfterTap(ticked, index),
                    }),
                ),
            "btn stretch-toggle",
        );
        toggle.setAttribute("aria-pressed", String(isTicked));
        if (isTicked) {
            toggle.prepend(
                h("span", { class: "icon icon-check", "aria-hidden": "true" }),
            );
        }
        toggle.dataset.key = `level-${habit.id}-${index}`;
        return [toggle];
    });
}

/** Whether the day's amount (a stepper or timer) is shown: always, unless a mixed habit's ticked levels come first. */
export function showsAmount(input: ControlInput): boolean {
    const habit = asOf(input.habit, input.day);
    const entry = input.ctx.store.current().log[habit.id]?.[input.day];
    return shownLevels(habit, entry).some(
        (index) => levelKind(habit, index) !== "check",
    );
}
