/** Repeat schedule controls shared by the habit form, and reading them back with plain-word problems. */
import type { Habit, Schedule } from "@oblomov/domain/types";
import { field, h, hint } from "../dom.ts";
import { DAYS_PER_MONTH, DAYS_PER_WEEK } from "./repeat-reading.ts";

const REPEAT_WORDS: Record<Schedule["type"], string> = {
    daily: "Every day",
    weekdays: "On chosen weekdays",
    weekly: "A number of times a week",
    interval: "Every few days",
    dates: "On dates each month",
    nth: "On a weekday each month",
    monthly: "A number of times a month",
};
const WEEKDAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
/** Weeks start on Monday, as weekly goals count them. */
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
const WEEKS_OF_MONTH: readonly (readonly [week: number, name: string])[] = [
    [1, "First"],
    [2, "Second"],
    [3, "Third"],
    [4, "Fourth"],
    [-1, "Last"],
];

export const option = (value: string, label: string, selected = false) =>
    h("option", { value, selected: selected ? "" : false }, label);
function amountFor(schedule: Schedule): number {
    if ("times" in schedule) {
        return schedule.times;
    }
    return schedule.type === "interval" ? schedule.every : 1;
}

/** A number box with its limits and, optionally, a line explaining it. */
function numberField(
    label: string,
    name: string,
    spec: {
        readonly value: number;
        readonly max?: number;
        readonly hint?: string;
    },
): HTMLElement {
    const input = h("input", {
        name,
        type: "number",
        value: spec.value,
        min: 1,
        max: spec.max,
        inputmode: "numeric",
        "data-key": name,
    });
    const box = h("label", {}, label, input);
    return spec.hint
        ? h("div", { class: "explained" }, box, hint(input, spec.hint))
        : box;
}

function amountFields(habit: Habit): HTMLElement[] {
    const amount = (type: Schedule["type"]) =>
        habit.schedule.type === type ? amountFor(habit.schedule) : 1;
    return [
        forType(
            ["weekly"],
            numberField("Times each week", "repeatAmount-weekly", {
                value: amount("weekly"),
                max: DAYS_PER_WEEK,
                hint: "On any days of the week.",
            }),
        ),
        forType(
            ["interval"],
            numberField("Every how many days", "repeatAmount-interval", {
                value: amount("interval"),
            }),
        ),
        forType(
            ["monthly"],
            numberField("Times each month", "repeatAmount-monthly", {
                value: amount("monthly"),
                max: DAYS_PER_MONTH,
                hint: "On any days of the month.",
            }),
        ),
    ];
}

const forType = (types: Schedule["type"][], child: HTMLElement): HTMLElement =>
    h("div", { "data-repeat-for": types.join(" ") }, child);

function weekdayFields(habit: Habit): HTMLElement {
    const selected =
        habit.schedule.type === "weekdays" ? habit.schedule.days : [];
    return h(
        "fieldset",
        {},
        h("legend", {}, "Weekdays"),
        ...WEEK_ORDER.map((day) =>
            h(
                "label",
                { class: "weekday-choice" },
                h("input", {
                    type: "checkbox",
                    name: "weekday",
                    value: day,
                    checked: selected.includes(day),
                }),
                WEEKDAY_NAMES[day] ?? "",
            ),
        ),
    );
}

function startFrom(habit: Habit): HTMLElement {
    const from =
        habit.schedule.type === "interval"
            ? (habit.schedule.from ?? habit.startDate)
            : habit.startDate;
    const input = h("input", {
        name: "repeatFrom",
        type: "date",
        value: from,
        "data-key": "repeatFrom",
    });
    return h(
        "div",
        { class: "explained" },
        h("label", {}, "Start from", input),
        hint(input, "Days are counted from this first day."),
    );
}

function monthDates(habit: Habit): HTMLElement {
    const box = field(
        "Days of the month",
        "monthDates",
        habit.schedule.type === "dates" ? habit.schedule.days.join(", ") : "1",
    );
    const input = box.querySelector("input") ?? box;
    input.setAttribute("placeholder", "e.g. 1, 15");
    return h(
        "div",
        { class: "explained" },
        box,
        hint(input, "31 means the last day of any month."),
    );
}

function nthFields(habit: Habit): HTMLElement[] {
    const nth = habit.schedule.type === "nth" ? habit.schedule : null;
    return [
        h(
            "label",
            {},
            "Week of month",
            h(
                "select",
                { name: "nthWeek" },
                ...WEEKS_OF_MONTH.map(([week, name]) =>
                    option(String(week), name, nth?.week === week),
                ),
            ),
        ),
        h(
            "label",
            {},
            "Day of week",
            h(
                "select",
                { name: "nthDay" },
                ...WEEK_ORDER.map((day) =>
                    option(
                        String(day),
                        WEEKDAY_NAMES[day] ?? "",
                        nth?.day === day,
                    ),
                ),
            ),
        ),
    ];
}

export function repeatFields(habit: Habit): HTMLElement {
    const select = h(
        "select",
        { name: "repeat" },
        ...(Object.keys(REPEAT_WORDS) as Schedule["type"][]).map((type) =>
            option(type, REPEAT_WORDS[type], habit.schedule.type === type),
        ),
    );
    const repeat = h(
        "div",
        { class: "repeat-fields" },
        h("label", {}, "Repeat", select),
        ...amountFields(habit),
        forType(["weekdays"], weekdayFields(habit)),
        forType(["interval"], startFrom(habit)),
        forType(["dates"], monthDates(habit)),
        ...nthFields(habit).map((child) => forType(["nth"], child)),
        h("p", { class: "empty next-due" }),
    );
    const update = () => {
        for (const group of repeat.querySelectorAll<HTMLElement>(
            "[data-repeat-for]",
        )) {
            group.hidden = !group.dataset.repeatFor
                ?.split(" ")
                .includes(select.value);
        }
    };
    select.addEventListener("change", update);
    update();
    return repeat;
}
