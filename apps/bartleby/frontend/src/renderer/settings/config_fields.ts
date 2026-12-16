import type { FieldDefinition, FieldGroupName } from "../../types/types.ts";

export const FIELDS: Record<FieldGroupName, FieldDefinition[]> = {
    display: [
        {
            hint: "Shows the word estimate under reading progress.",
            id: "books_show_word_count",
            label: "Show word counts on Library cards",
            type: "checkbox",
        },
        {
            hint: "Shows which book each book waits for (After: …).",
            id: "books_show_blocker_meta",
            label: "Show After Book on Library cards",
            type: "checkbox",
        },
        {
            hint: "Shows each book's shelf (Shelf: …).",
            id: "books_show_shelf_meta",
            label: "Show shelf on Library cards",
            type: "checkbox",
        },
    ],
    minutes: [
        {
            id: "minutes_per_day",
            label: "Minutes per day",
            max: 1440,
            min: 1,
            step: "1",
            type: "number",
        },
    ],
    plan: [
        {
            id: "wpm_base",
            label: "Base reading speed (words/minute)",
            max: 9999,
            min: 1,
            step: "1",
            type: "number",
        },
        {
            id: "min_books_per_day",
            label: "Minimum books per day",
            max: 9999,
            min: 1,
            step: "1",
            type: "number",
        },
        {
            id: "max_books_per_day",
            label: "Maximum books per day",
            max: 9999,
            min: 1,
            step: "1",
            type: "number",
        },
    ],
};
