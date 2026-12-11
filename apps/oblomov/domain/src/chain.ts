import type { Chain, Habit, Step } from "./types.ts";

export const stepLabel = (step: Step, habits: Habit[]) =>
    step.type === "note"
        ? step.text
        : (habits.find((h) => h.id === step.habitId)?.name ?? "?");

/** The step before this habit in its chain, else the habit's own anchor. */
export function anchorFor(
    habit: Habit,
    chains: Chain[],
    habits: Habit[],
): string {
    for (const c of chains) {
        const i = c.steps.findIndex(
            (s) => s.type === "habit" && s.habitId === habit.id,
        );
        const before = c.steps[i - 1];
        if (i > 0 && before) {
            return stepLabel(before, habits);
        }
    }
    return habit.anchor;
}

/** Lowers a sentence's first letter to sit mid-sentence; an acronym ("SMS") keeps its capitals. */
function lower(s: string): string {
    const isAcronym = /^\p{Lu}{2}/u.test(s);
    return isAcronym ? s : s.charAt(0).toLowerCase() + s.slice(1);
}

const AFTER_I = /^after i\s+/iu;

/** The anchor as a first-person cue: "After I brush my teeth". An anchor typed with "After I" isn't doubled. */
export const afterI = (anchor: string) =>
    anchor ? `After I ${lower(anchor.replace(AFTER_I, ""))}` : "";

export const recipe = (anchor: string, tiny: string) =>
    anchor && tiny ? `${afterI(anchor)}, I will ${lower(tiny)}.` : "";

const WHEN = /^when\s+/iu;

/** An annoyance as a cue: "When my phone buzzes". A cue typed with "When" isn't doubled. */
export const whenCue = (annoyance: string) =>
    annoyance ? `When ${lower(annoyance.replace(WHEN, ""))}` : "";

/**
 * A habit's whole recipe: "After I brush my teeth, I will floss one tooth." An annoyance cue (a pearl habit)
 * reads "When …"; in a chain, the cue is the step before, which is always something the user does.
 */
export function recipeOf(
    habit: Habit,
    chains: Chain[],
    habits: Habit[],
): string {
    const cue = anchorFor(habit, chains, habits);
    const tiny = habit.levels[0]?.label ?? "";
    const isOwnAnnoyance = habit.pearl && cue === habit.anchor;
    if (!isOwnAnnoyance) {
        return recipe(cue, tiny);
    }
    return cue && tiny ? `${whenCue(cue)}, I will ${lower(tiny)}.` : "";
}
