/** Saved data for layout tests: one habit of every kind, in progress today, with a chain, a plan, and a running timer. */
import { shift, toKey } from "@oblomov/domain/dates";
import type { Habit } from "@oblomov/domain/types";
import {
    breathing,
    coffee,
    flossing,
    math,
    meditating,
    pushUps,
} from "../helpers/audit.ts";

const today = toKey(new Date());
const started = shift(today, -40);
const MS_PER_MINUTE = 60_000;

/** A long ladder with most of it done today, and long and short level names side by side. */
const jobs: Habit = {
    ...flossing,
    id: "jobs",
    name: "Open a job board",
    anchor: "",
    levels: [
        { label: "Open a job board", target: 1 },
        { label: "Find a relevant job", target: 1 },
        { label: "Apply to a job", target: 1 },
        { label: "Apply to three", target: 1 },
        { label: "Apply with a tailored resume and responses", target: 1 },
    ],
};

/** A long name that is also its tiny version, as people often write it. */
const leetcode: Habit = {
    ...breathing,
    id: "leet",
    name: "Read and re-submit an accepted leetcode problem",
    pearl: false,
    anchor: "",
    levels: [
        { label: "Read and re-submit an accepted leetcode problem", target: 1 },
    ],
};

const COLORED: Record<string, string> = { push: "#a3473a", jobs: "#5b4a8a" };

const habits: Habit[] = [
    flossing,
    pushUps,
    meditating,
    coffee,
    math,
    breathing,
    jobs,
    leetcode,
].map((habit) => ({
    ...habit,
    startDate: started,
    color: COLORED[habit.id] ?? "",
}));

export const seed = {
    app: "habit-track",
    version: 1,
    habits,
    log: {
        floss: {
            [today]: { value: 1, level: 0 },
            [shift(today, -1)]: { value: 1 },
        },
        push: { [today]: { value: 12 } },
        med: { [today]: { value: 3.2 } },
        coffee: { [today]: { value: 3 } },
        math: {},
        breathe: {},
        jobs: { [today]: { value: 1, level: 3 } },
    },
    chains: [
        {
            id: "morning",
            name: "Morning",
            steps: [
                { id: "s1", type: "note", text: "Make coffee" },
                { id: "s2", type: "habit", habitId: "med" },
            ],
        },
    ],
    aspirations: [
        {
            id: "sleep",
            text: "Sleep better",
            behaviors: [
                {
                    id: "b1",
                    text: "Floss",
                    impact: "low",
                    ease: "easy",
                    habitId: "floss",
                },
                {
                    id: "b2",
                    text: "No coffee after noon",
                    impact: "high",
                    ease: "hard",
                },
                { id: "b3", text: "Read in bed", impact: null, ease: null },
            ],
        },
    ],
    doneSteps: {},
    timers: { med: Date.now() - 2 * MS_PER_MINUTE },
    collapsed: [],
};
