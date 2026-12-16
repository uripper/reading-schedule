import type { DateKey } from "./types.ts";

/*
 * Day keys are `yyyy-MM-dd`. Maths runs on whole UTC day numbers, so it's fast (years of history are walked on
 * every render) and unaffected by daylight saving. date-fns is still used for display formatting.
 */

const DAY_MS = 86_400_000;
const pad = (n: number) => String(n).padStart(2, "0");

const toNum = (k: DateKey) =>
    Date.UTC(
        Number(k.slice(0, 4)),
        Number(k.slice(5, 7)) - 1,
        Number(k.slice(8, 10)),
    ) / DAY_MS;

function fromNum(n: number): DateKey {
    const d = new Date(n * DAY_MS);
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** Local calendar day of a Date. */
export const toKey = (d: Date): DateKey =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** Local midnight of a day (for display). */
export const fromKey = (k: DateKey): Date =>
    new Date(
        Number(k.slice(0, 4)),
        Number(k.slice(5, 7)) - 1,
        Number(k.slice(8, 10)),
    );
export const today = (): DateKey => toKey(new Date());
export const shift = (k: DateKey, days: number): DateKey =>
    fromNum(toNum(k) + days);
export const daysBetween = (from: DateKey, to: DateKey) =>
    toNum(to) - toNum(from);
/** 0 = Sunday. */
export const weekday = (k: DateKey) => new Date(toNum(k) * DAY_MS).getUTCDay();
/** Monday of the day's week. */
export const weekStart = (k: DateKey): DateKey =>
    shift(k, -((weekday(k) + 6) % 7));

/** First day of the day's month. */
export const monthStart = (k: DateKey): DateKey => `${k.slice(0, 8)}01`;
export const monthDay = (k: DateKey) => Number(k.slice(8, 10));
export const daysInMonth = (k: DateKey) =>
    new Date(
        Date.UTC(Number(k.slice(0, 4)), Number(k.slice(5, 7)), 0),
    ).getUTCDate();

/** Inclusive list of days from `from` to `to`. */
export function range(from: DateKey, to: DateKey): DateKey[] {
    const a = toNum(from);
    const n = toNum(to) - a;
    const out: DateKey[] = [];
    for (let i = 0; i <= n; i++) {
        out.push(fromNum(a + i));
    }
    return out;
}
