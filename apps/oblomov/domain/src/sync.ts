import type { Backup } from "./backup.ts";
import type { Aspiration, Chain, Entry, Habit } from "./types.ts";

/** Everything that syncs between devices. */
export type SyncData = Backup & { timers: Record<string, number> };

/** One record and when it last changed (ms). `v: null` marks a delete. */
export type Stamped = { t: number; v: unknown };
/** All records keyed by kind and id, e.g. `habit:<id>`, `log:<habitId>:<day>`. */
export type Entries = Record<string, Stamped>;

const lists = {
    habit: "habits",
    chain: "chains",
    goal: "aspirations",
} as const;
type ListKind = keyof typeof lists;

function flatten(d: SyncData): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    for (const kind of Object.keys(lists) as ListKind[]) {
        const items = d[lists[kind]] as { id: string }[];
        for (const x of items) {
            out[`${kind}:${x.id}`] = x;
        }
        out[`order:${kind}`] = items.map((x) => x.id);
    }
    for (const [id, days] of Object.entries(d.log)) {
        for (const [day, e] of Object.entries(days)) {
            out[`log:${id}:${day}`] = e;
        }
    }
    for (const [day, ids] of Object.entries(d.doneSteps)) {
        out[`steps:${day}`] = ids;
    }
    for (const [id, start] of Object.entries(d.timers)) {
        out[`timer:${id}`] = start;
    }
    return out;
}

/** Dates every record that is new, changed or gone since `prev`. Unchanged records keep their date. */
export function stamp(prev: Entries, data: SyncData, now: number): Entries {
    const flat = flatten(data);
    const out: Entries = {};
    for (const [k, old] of Object.entries(prev)) {
        if (!(k in flat)) {
            out[k] = old.v === null ? old : { t: now, v: null };
        }
    }
    for (const [k, v] of Object.entries(flat)) {
        const old = prev[k];
        out[k] =
            old && JSON.stringify(old.v) === JSON.stringify(v)
                ? old
                : { t: now, v };
    }
    return out;
}

/** Newer wins; a tie goes to the larger value, so every device picks the same side whatever order it merges in. */
function wins(e: Stamped, other: Stamped | undefined): boolean {
    if (!other || e.t !== other.t) {
        return !other || e.t > other.t;
    }
    return JSON.stringify(e.v).localeCompare(JSON.stringify(other.v)) > 0;
}

/** Per record, the newer side wins. */
export function merge(a: Entries, b: Entries): Entries {
    const out: Entries = { ...a };
    for (const [k, e] of Object.entries(b)) {
        if (wins(e, out[k])) {
            setOwn(out, k, e);
        }
    }
    return out;
}

/** Sets an own property even for keys like `__proto__`, so a synced key can never reach a prototype. */
function setOwn<T>(target: Record<string, T>, key: string, value: T): void {
    Object.defineProperty(target, key, {
        value,
        enumerable: true,
        writable: true,
        configurable: true,
    });
}

function ownDays(d: SyncData, habitId: string): Record<string, Entry> {
    if (!Object.hasOwn(d.log, habitId)) {
        setOwn(d.log, habitId, {});
    }
    return d.log[habitId] ?? {};
}

/** One stored record, split into its kind (`steps`), the rest of its key, and its value. */
interface StoredRecord {
    readonly kind: string;
    readonly rest: string;
    readonly value: unknown;
}

const RECORD_READERS: Record<string, (d: SyncData, r: StoredRecord) => void> = {
    log: (d, { rest, value }) => {
        const j = rest.lastIndexOf(":");
        setOwn(ownDays(d, rest.slice(0, j)), rest.slice(j + 1), value as Entry);
    },
    steps: (d, { rest, value }) => {
        setOwn(d.doneSteps, rest, value as string[]);
    },
    timer: (d, { rest, value }) => {
        setOwn(d.timers, rest, value as number);
    },
};

/** Puts a log, step, or timer record into `d`; unknown kinds are ignored. */
function readRecord(d: SyncData, r: StoredRecord): void {
    if (Object.hasOwn(RECORD_READERS, r.kind)) {
        RECORD_READERS[r.kind]?.(d, r);
    }
}

export function fromEntries(entries: Entries): SyncData {
    const d: SyncData = {
        habits: [],
        log: {},
        chains: [],
        aspirations: [],
        doneSteps: {},
        timers: {},
    };
    const items: Record<ListKind, Map<string, unknown>> = {
        habit: new Map(),
        chain: new Map(),
        goal: new Map(),
    };
    const order: Partial<Record<ListKind, string[]>> = {};
    for (const k of Object.keys(entries).sort()) {
        const entry = entries[k];
        if (!entry || entry.v === null) {
            continue;
        }
        const i = k.indexOf(":");
        const kind = k.slice(0, i);
        const rest = k.slice(i + 1);
        if (Object.hasOwn(lists, kind)) {
            items[kind as ListKind].set(rest, entry.v);
        } else if (kind === "order" && Object.hasOwn(lists, rest)) {
            order[rest as ListKind] = entry.v as string[];
        } else {
            readRecord(d, { kind, rest, value: entry.v });
        }
    }
    for (const kind of Object.keys(lists) as ListKind[]) {
        const map = items[kind];
        const ids = [
            ...(order[kind] ?? []).filter((id) => map.has(id)),
            ...[...map.keys()].filter((id) => !order[kind]?.includes(id)),
        ];
        (d[lists[kind]] as (Habit | Chain | Aspiration)[]) = ids.map(
            (id) => map.get(id) as Habit & Chain & Aspiration,
        );
    }
    return d;
}

/** Decodes a URL part; broken percent-encoding is kept as typed rather than failing the whole redirect. */
function decodePart(text: string): string {
    try {
        return decodeURIComponent(text);
    } catch (error) {
        if (error instanceof URIError) {
            return text;
        }
        throw error;
    }
}

/** Query and fragment params of an auth redirect URL. */
export function authParams(url: string): Record<string, string> {
    const out: Record<string, string> = {};
    const tail = url.split(/[?#]/).slice(1).join("&");
    for (const pair of tail.split("&")) {
        if (!pair) {
            continue;
        }
        const [k = "", ...v] = pair.split("=");
        out[decodePart(k)] = decodePart(v.join("="));
    }
    return out;
}
