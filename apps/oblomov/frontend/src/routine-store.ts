/** Keep stable ids in storage. Array positions are local to the current view. */
import type { AppState } from "@oblomov/domain/app-state";
import { today } from "@oblomov/domain/dates";
import { newHabit } from "@oblomov/domain/habit";
import { levelOn } from "@oblomov/domain/progress";
import { isShown } from "@oblomov/domain/schedule";
import type { Entry, Habit, HabitLog, Schedule } from "@oblomov/domain/types";
import { applyEdit } from "@oblomov/domain/versions";
import { readLinks, saveLinks, type Links } from "./routine-links.ts";

import { type Counter, counterOf, countEntry } from "./daily-count.ts";
const DAY = 86400000;
const dayOf = (key: string) => Date.parse(key) / DAY;
const iso = (n: number) => new Date(n * DAY).toISOString().slice(0, 10);
type Occurrence = { name: string; stretch: string | null };
type Records = Record<number, Occurrence[]>;
interface Details {
    cat: string;
    time: string;
    pin: boolean;
    paused: boolean;
    archived: string | null;
    reviewedOn?: string;
    event: boolean;
}
type SavedHabit = Habit & { routine?: Details };
export interface Repeat {
    mode: string;
    days?: number[];
    base: number;
    n?: number;
}
interface Action {
    id: string;
    raw: string;
    cue: string;
    levels: string[];
    pearl: boolean;
    celebrate: string;
    schedule: Repeat;
    created: number;
    entries: Records;
    skip: boolean;
    canCount?: boolean;
    counter?: Counter;
    changed?: Set<number>;
    reviewed: boolean;
    cat: string;
    time: string;
    pin: boolean;
    paused: boolean;
    archived: string | null;
}
export interface Routine extends Links {
    habits: Action[];
}

function repeatOf(h: SavedHabit): Repeat {
    const s = h.schedule;
    const base = dayOf(h.startDate);
    if (h.routine?.event) {
        return { mode: "event", base };
    }
    if (s.type === "weekdays") {
        return { mode: "week", days: s.days, base };
    }
    if (s.type === "interval") {
        return {
            mode: "interval",
            n: s.every,
            base: dayOf(s.from ?? h.startDate),
        };
    }
    return { mode: "daily", base };
}
function scheduleOf(s: Repeat, old: Habit): Schedule {
    if (s.mode === "week") {
        return { type: "weekdays", days: s.days ?? [] };
    }
    if (s.mode === "interval") {
        return { type: "interval", every: s.n ?? 2, from: iso(s.base) };
    }
    if (["weekly", "dates", "nth", "monthly"].includes(old.schedule.type)) {
        return old.schedule;
    }
    return { type: "daily" };
}
function previousStretch(h: Habit, level: number) {
    if (level <= 0) {
        return null;
    }
    const stretch = h.levels[level];
    return (
        stretch?.label || (h.kind === "count" ? String(stretch?.target) : null)
    );
}
function readEntries(h: Habit, log: HabitLog): Records {
    const out: Records = {};
    for (const [date, entry] of Object.entries(log)) {
        const repetitions = (entry as Entry & { repetitions?: Occurrence[] })
            .repetitions;
        const level = levelOn(h, log, date);
        if (entry.skipped || date > today()) {
            continue;
        }
        if (h.kind !== "count" && repetitions?.length) {
            out[dayOf(date)] = structuredClone(repetitions);
        } else if (level >= 0) {
            out[dayOf(date)] = [
                { name: h.name, stretch: previousStretch(h, level) },
            ];
        }
    }
    return out;
}
function appearance(h: SavedHabit) {
    const meta: Partial<Details> = h.routine ?? {};
    return {
        cat: meta.cat ?? "General",
        time: meta.time ?? "Any time",
        pin: Boolean(meta.pin),
        paused: Boolean(meta.paused),
        archived: h.archived ? (meta.archived ?? "Retired") : null,
        reviewed: meta.reviewedOn === today(),
    };
}
function actionOf(h: SavedHabit, log: HabitLog) {
    return {
        id: h.id,
        raw: h.name,
        created: dayOf(h.startDate),
        cue: h.pearl ? h.anchor : "I " + h.anchor,
        pearl: h.pearl,
        celebrate: h.celebration,
        levels: h.levels.slice(1).map((l) => l.label),
        schedule: repeatOf(h),
        entries: readEntries(h, log),
        canCount: h.kind === "check" && h.levels.length === 1,
        counter: counterOf(h, log),
        skip: Boolean(log[today()]?.skipped),
        ...appearance(h),
        scheduled: isShown(h, today(), log),
    };
}
export function readRoutine(state: AppState) {
    return {
        habits: state.habits.map((h) => actionOf(h, state.log[h.id] ?? {})),
        ...readLinks(state),
    };
}
function detailsOf(a: Action): Details {
    return {
        cat: a.cat,
        time: a.time,
        pin: a.pin,
        paused: a.paused,
        archived: a.archived,
        reviewedOn: a.reviewed ? today() : undefined,
        event: a.schedule.mode === "event",
    };
}
function levelsOf(a: Action, old: Habit) {
    if (old.kind !== "check") {
        return old.levels;
    }
    const tiny =
        old.levels[0]?.label === old.name ? a.raw : old.levels[0]?.label;
    return [
        { label: tiny ?? a.raw, target: 1 },
        ...a.levels.map((label) => ({ label, target: 1 })),
    ];
}
function saveAction(a: Action, previous: Habit | undefined): SavedHabit {
    const anchor = a.pearl ? a.cue : a.cue.replace(/^I /u, "");
    const old =
        previous ??
        newHabit({
            id: a.id,
            name: a.raw,
            tinyVersion: a.raw,
            anchor,
            startDate: iso(a.created),
        });
    const edited = {
        ...old,
        name: a.raw,
        anchor,
        archived: Boolean(a.archived),
        pearl: a.pearl,
        celebration: a.celebrate,
        kind: a.counter ? ("count" as const) : old.kind,
        unit: a.counter?.unit ?? old.unit,
        levels: a.counter?.levels ?? levelsOf(a, old),
        schedule: scheduleOf(a.schedule, old),
    };
    return { ...applyEdit(old, edited, today()), routine: detailsOf(a) };
}
function updateSkip(next: HabitLog, skipped: boolean) {
    const date = today();
    if (skipped) {
        next[date] = { value: 0, skipped: true };
    } else if (next[date]?.skipped) {
        delete next[date];
    }
}
function saveLog(a: Action, log: HabitLog): HabitLog {
    const next = { ...log };
    for (const d of a.changed ?? []) {
        const repetitions = a.entries[d] ?? [];
        const key = iso(d);
        if (a.counter) {
            const entry = countEntry(d, a.counter, repetitions.length > 0);
            if (entry) {
                next[key] = entry;
            } else {
                delete next[key];
            }
            continue;
        }
        const stretch = repetitions.at(-1)?.stretch;
        if (!repetitions.length) {
            delete next[key];
            continue;
        }
        const record = {
            value: 1,
            level: a.levels.indexOf(stretch ?? "") + 1,
            repetitions: structuredClone(repetitions),
        };
        next[key] = record;
    }
    updateSkip(next, a.skip);
    return next;
}
export function saveRoutine(state: AppState, model: Routine): AppState {
    const old = new Map(state.habits.map((h) => [h.id, h]));
    const habits = model.habits.map((a) => saveAction(a, old.get(a.id)));
    const log = { ...state.log };
    for (const a of model.habits) {
        const saved = saveLog(a, log[a.id] ?? {});
        if (Object.keys(saved).length) {
            log[a.id] = saved;
        } else {
            delete log[a.id];
        }
    }
    return { ...state, habits, log, ...saveLinks({ ...state, habits }, model) };
}
