/** Reading the habit form's repeat fields back into a schedule, with a plain-word problem when a field can't be used. */
import type { Schedule } from "@oblomov/domain/types";

export const DAYS_PER_WEEK = 7;
export const DAYS_PER_MONTH = 31;

export const valueOf = (form: HTMLFormElement, name: string) =>
    (
        form.elements.namedItem(name) as
            | HTMLInputElement
            | HTMLSelectElement
            | null
    )?.value ?? "";

/** The schedule as typed, or the first field that needs fixing and what to do about it. */
export type ScheduleReading =
    | { readonly ok: true; readonly schedule: Schedule }
    | {
          readonly ok: false;
          readonly field: Element | null;
          readonly message: string;
      };

interface Count {
    readonly name: string;
    readonly max: number;
    readonly message: string;
}

const problem = (
    form: HTMLFormElement,
    name: string,
    message: string,
): ScheduleReading => ({
    ok: false,
    field: form.querySelector(`[name="${name}"]`),
    message,
});

/** A whole number from 1 to `max`, or null. */
function wholeNumber(form: HTMLFormElement, count: Count): number | null {
    const value = Number(valueOf(form, count.name));
    return Number.isInteger(value) && value >= 1 && value <= count.max
        ? value
        : null;
}

function readDates(form: HTMLFormElement): ScheduleReading {
    const parts = valueOf(form, "monthDates")
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean);
    const days = parts.map(Number);
    const isValid =
        days.length > 0 &&
        days.every((d) => Number.isInteger(d) && d >= 1 && d <= DAYS_PER_MONTH);
    return isValid
        ? { ok: true, schedule: { type: "dates", days } }
        : problem(
              form,
              "monthDates",
              "Use days from 1 to 31, separated by commas, like 1, 15.",
          );
}

function readCounted(
    form: HTMLFormElement,
    type: "weekly" | "monthly" | "interval",
): ScheduleReading {
    const counts: Record<typeof type, Count> = {
        weekly: {
            name: "repeatAmount-weekly",
            max: DAYS_PER_WEEK,
            message: "Times each week must be 1 to 7.",
        },
        monthly: {
            name: "repeatAmount-monthly",
            max: DAYS_PER_MONTH,
            message: "Times each month must be 1 to 31.",
        },
        interval: {
            name: "repeatAmount-interval",
            max: Number.MAX_SAFE_INTEGER,
            message: "Every how many days must be 1 or more.",
        },
    };
    const count = counts[type];
    const amount = wholeNumber(form, count);
    if (amount === null) {
        return problem(form, count.name, count.message);
    }
    if (type === "interval") {
        return {
            ok: true,
            schedule: {
                type,
                every: amount,
                from: valueOf(form, "repeatFrom"),
            },
        };
    }
    return { ok: true, schedule: { type, times: amount } };
}

export function readSchedule(form: HTMLFormElement): ScheduleReading {
    const type = valueOf(form, "repeat");
    switch (type) {
        case "weekdays": {
            const days = [
                ...form.querySelectorAll<HTMLInputElement>(
                    'input[name="weekday"]:checked',
                ),
            ].map((input) => Number(input.value));
            return days.length
                ? { ok: true, schedule: { type, days } }
                : problem(form, "weekday", "Pick at least one day.");
        }
        case "weekly":
        case "monthly":
        case "interval":
            return readCounted(form, type);
        case "dates":
            return readDates(form);
        case "nth":
            return {
                ok: true,
                schedule: {
                    type,
                    week: Number(valueOf(form, "nthWeek")),
                    day: Number(valueOf(form, "nthDay")),
                },
            };
        default:
            return { ok: true, schedule: { type: "daily" } };
    }
}
