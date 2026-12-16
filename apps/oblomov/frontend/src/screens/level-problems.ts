/** What's wrong with the levels as typed: unnamed, a target that isn't a number, or a name that says another number. */
import { levelKind } from "@oblomov/domain/levels";
import type { Habit } from "@oblomov/domain/types";
import { parseTarget } from "./habit-levels.ts";
import { valueOf } from "./repeat-reading.ts";

export /** A field to fix, and what to do about it. */
interface Problem {
    readonly field: Element | null;
    readonly message: string;
}

export const input = (form: HTMLFormElement, name: string) =>
    form.querySelector<HTMLInputElement>(`[name="${name}"]`);

/** The one number a level's name states ("Do 3" says 3), or null if it states none or several. */
function numberIn(label: string): number | null {
    const numbers = label.match(/\d+(\.\d+)?/gu) ?? [];
    return numbers.length === 1 && !label.includes(":")
        ? Number(numbers[0])
        : null;
}

const levelTitle = (index: number): string =>
    index === 0 ? "The tiny version" : `Stretch ${index}`;

/** A ticked level needs a name; a measured one left blank is named by its target. */
function unnamedLevel(
    form: HTMLFormElement,
    habit: Habit,
    index: number,
): Problem[] {
    if (
        levelKind(habit, index) !== "check" ||
        valueOf(form, `level-${index}`).trim()
    ) {
        return [];
    }
    const message =
        index === 0
            ? "Enter the tiny version."
            : `Enter a name for stretch ${index}.`;
    return [{ field: input(form, `level-${index}`), message }];
}

/** A measured level's name and target must say the same number ("Do 3" with a target of 4 is a typo). */
function mismatchedTarget(
    form: HTMLFormElement,
    habit: Habit,
    index: number,
): Problem[] {
    const kind = levelKind(habit, index);
    const said = numberIn(valueOf(form, `level-${index}`));
    const target =
        kind === "check"
            ? null
            : parseTarget(kind, valueOf(form, `target-${index}`));
    if (said === null || target === null || said === target) {
        return [];
    }
    return [
        {
            field: input(form, `level-${index}`),
            message: `${levelTitle(index)} says ${said} but its target is ${target}.`,
        },
    ];
}

function missingTarget(
    form: HTMLFormElement,
    habit: Habit,
    index: number,
): Problem[] {
    const kind = levelKind(habit, index);
    if (
        kind === "check" ||
        parseTarget(kind, valueOf(form, `target-${index}`)) !== null
    ) {
        return [];
    }
    return [
        {
            field: input(form, `target-${index}`),
            message: "Enter a number for each target.",
        },
    ];
}

export function levelProblems(form: HTMLFormElement, habit: Habit): Problem[] {
    return habit.levels.flatMap((_, index) => [
        ...unnamedLevel(form, habit, index),
        ...mismatchedTarget(form, habit, index),
        ...missingTarget(form, habit, index),
    ]);
}
