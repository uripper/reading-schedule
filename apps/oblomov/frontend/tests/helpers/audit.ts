/** One habit of every kind, with stretches, as a real user would set them up: the screen audit's seed data. */
import type { Habit } from "@oblomov/domain/types";
import { day, habit } from "./app.ts";

export const flossing: Habit = {
    ...habit,
    id: "floss",
    name: "Floss",
    levels: [
        { label: "Floss one tooth", target: 1 },
        { label: "Floss all teeth", target: 1 },
    ],
};
export const pushUps: Habit = {
    ...habit,
    id: "push",
    name: "Push-ups",
    kind: "count",
    unit: "push-ups",
    anchor: "pee in the morning",
    levels: [
        { label: "2 push-ups", target: 2 },
        { label: "10 push-ups", target: 10 },
        { label: "25 push-ups", target: 25 },
    ],
};
export const meditating: Habit = {
    ...habit,
    id: "med",
    name: "Meditate",
    kind: "timer",
    unit: "min",
    anchor: "pour my coffee",
    levels: [
        { label: "Sit for a minute", target: 1 },
        { label: "Five minutes", target: 5 },
        { label: "Fifteen minutes", target: 15 },
    ],
};
export const coffee: Habit = {
    ...habit,
    id: "coffee",
    name: "Coffee",
    kind: "limit",
    unit: "cups",
    anchor: "",
    levels: [{ label: "At most 2 cups", target: 2 }],
};
export const math: Habit = {
    ...habit,
    id: "math",
    name: "Look at a math problem",
    kind: "count",
    unit: "problems",
    anchor: "open my laptop",
    levels: [
        { label: "Look at a problem", target: 1, check: true },
        { label: "Solve it", target: 1, check: true },
        { label: "Solve 5", target: 5 },
    ],
};
export const breathing: Habit = {
    ...habit,
    id: "breathe",
    name: "Breathe",
    anchor: "my phone buzzes",
    pearl: true,
    levels: [{ label: "Take one slow breath", target: 1 }],
};

/** The card on Today for the habit named `name`. */
export function cardFor(name: string): HTMLElement {
    const card = [
        ...document.querySelectorAll<HTMLElement>(".habit-card"),
    ].find((item) => item.querySelector(".btn-heading")?.textContent === name);
    if (!card) {
        throw new Error(`No card for ${name}`);
    }
    return card;
}

export const today = day;
