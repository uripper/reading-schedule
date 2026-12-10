/** Repeat schedule controls shared by the habit form. */
import type { Habit, Schedule } from "@oblomov/domain/types";
import { field, h, typedField } from "../dom.ts";

const repeats: Schedule["type"][] = [
    "daily",
    "weekdays",
    "weekly",
    "interval",
    "dates",
    "nth",
    "monthly",
];
const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const option = (value: string, label: string, selected = false) =>
    h("option", { value, selected: selected ? "" : false }, label);
export const valueOf = (form: HTMLFormElement, name: string) =>
    (
        form.elements.namedItem(name) as
            | HTMLInputElement
            | HTMLSelectElement
            | null
    )?.value ?? "";

export function scheduleFrom(form: HTMLFormElement): Schedule {
    const type = valueOf(form, "repeat");
    const amount = Math.max(1, Number(valueOf(form, `repeatAmount-${type}`)));
    const days = [
        ...form.querySelectorAll<HTMLInputElement>(
            'input[name="weekday"]:checked',
        ),
    ].map((input) => Number(input.value));
    switch (type) {
        case "weekdays":
            return { type, days };
        case "weekly":
            return { type, times: amount };
        case "interval":
            return { type, every: amount, from: valueOf(form, "repeatFrom") };
        case "dates":
            return {
                type,
                days: valueOf(form, "monthDates")
                    .split(",")
                    .map(Number)
                    .filter((day) => day >= 1 && day <= 31),
            };
        case "nth":
            return {
                type,
                week: Number(valueOf(form, "nthWeek")),
                day: Number(valueOf(form, "nthDay")),
            };
        case "monthly":
            return { type, times: amount };
        default:
            return { type: "daily" };
    }
}

function amountFor(schedule: Schedule): number {
    if ("times" in schedule) {
        return schedule.times;
    }
    if (schedule.type === "interval") {
        return schedule.every;
    }
    return 1;
}

export function repeatFields(habit: Habit): HTMLElement {
    const repeat = h("div", { class: "repeat-fields" });
    const select = h(
        "select",
        { name: "repeat", "aria-label": "Repeat" },
        ...repeats.map((type) =>
            option(
                type,
                {
                    daily: "Daily",
                    weekdays: "Chosen weekdays",
                    weekly: "Times a week",
                    interval: "Every N days",
                    dates: "Dates each month",
                    nth: "Weekday each month",
                    monthly: "Times a month",
                }[type],
                habit.schedule.type === type,
            ),
        ),
    );
    repeat.append(h("label", {}, "Repeat", select));
    const forType = (types: Schedule["type"][], child: HTMLElement) =>
        h("div", { "data-repeat-for": types.join(" ") }, child);
    repeat.append(
        forType(
            ["weekly"],
            typedField("Times each week", "repeatAmount-weekly", {
                value: String(
                    habit.schedule.type === "weekly"
                        ? amountFor(habit.schedule)
                        : 1,
                ),
                type: "number",
            }),
        ),
    );
    repeat.append(
        forType(
            ["interval"],
            typedField("Every how many days", "repeatAmount-interval", {
                value: String(
                    habit.schedule.type === "interval"
                        ? amountFor(habit.schedule)
                        : 1,
                ),
                type: "number",
            }),
        ),
    );
    repeat.append(
        forType(
            ["monthly"],
            typedField("Times each month", "repeatAmount-monthly", {
                value: String(
                    habit.schedule.type === "monthly"
                        ? amountFor(habit.schedule)
                        : 1,
                ),
                type: "number",
            }),
        ),
    );
    const selectedDays =
        habit.schedule.type === "weekdays" ? habit.schedule.days : [];
    repeat.append(
        forType(
            ["weekdays"],
            h(
                "fieldset",
                {},
                h("legend", {}, "Weekdays"),
                ...weekdays.map((day, index) =>
                    h(
                        "label",
                        { class: "weekday-choice" },
                        h("input", {
                            type: "checkbox",
                            name: "weekday",
                            value: index,
                            checked: selectedDays.includes(index),
                        }),
                        day,
                    ),
                ),
            ),
        ),
    );
    repeat.append(
        forType(
            ["interval"],
            typedField("Start from", "repeatFrom", {
                value:
                    habit.schedule.type === "interval"
                        ? (habit.schedule.from ?? habit.startDate)
                        : habit.startDate,
                type: "date",
            }),
        ),
    );
    repeat.append(
        forType(
            ["dates"],
            field(
                "Days of the month (for example, 1, 15)",
                "monthDates",
                habit.schedule.type === "dates"
                    ? habit.schedule.days.join(",")
                    : "1",
            ),
        ),
    );
    repeat.append(
        forType(
            ["nth"],
            h(
                "label",
                {},
                "Week of month",
                h(
                    "select",
                    { name: "nthWeek" },
                    ...[1, 2, 3, 4, -1].map((week) =>
                        option(
                            String(week),
                            week === -1 ? "Last" : String(week),
                            habit.schedule.type === "nth" &&
                                habit.schedule.week === week,
                        ),
                    ),
                ),
            ),
        ),
    );
    repeat.append(
        forType(
            ["nth"],
            h(
                "label",
                {},
                "Day of week",
                h(
                    "select",
                    { name: "nthDay" },
                    ...weekdays.map((day, index) =>
                        option(
                            String(index),
                            day,
                            habit.schedule.type === "nth" &&
                                habit.schedule.day === index,
                        ),
                    ),
                ),
            ),
        ),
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
