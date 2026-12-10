import type { Backup } from "./backup"
import type { Aspiration, Chain, Entry, Habit } from "./types"

/** Everything that syncs between devices. */
export type SyncData = Backup & { timers: Record<string, number> }

/** One record and when it last changed (ms). `v: null` marks a delete. */
export type Stamped = { t: number; v: unknown }
/** All records keyed by kind and id, e.g. `habit:<id>`, `log:<habitId>:<day>`. */
export type Entries = Record<string, Stamped>

const lists = { habit: "habits", chain: "chains", goal: "aspirations" } as const
type ListKind = keyof typeof lists

function flatten(d: SyncData): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const kind of Object.keys(lists) as ListKind[]) {
    const items = d[lists[kind]] as { id: string }[]
    for (const x of items) out[`${kind}:${x.id}`] = x
    out[`order:${kind}`] = items.map((x) => x.id)
  }
  for (const [id, days] of Object.entries(d.log)) for (const [day, e] of Object.entries(days)) out[`log:${id}:${day}`] = e
  for (const [day, ids] of Object.entries(d.doneSteps)) out[`steps:${day}`] = ids
  for (const [id, start] of Object.entries(d.timers)) out[`timer:${id}`] = start
  return out
}

/** Dates every record that is new, changed or gone since `prev`. Unchanged records keep their date. */
export function stamp(prev: Entries, data: SyncData, now: number): Entries {
  const flat = flatten(data)
  const out: Entries = {}
  for (const [k, old] of Object.entries(prev)) {
    if (!(k in flat)) out[k] = old.v === null ? old : { t: now, v: null }
  }
  for (const [k, v] of Object.entries(flat)) {
    const old = prev[k]
    out[k] = old && JSON.stringify(old.v) === JSON.stringify(v) ? old : { t: now, v }
  }
  return out
}

/** Per record, the newer side wins. */
export function merge(a: Entries, b: Entries): Entries {
  const out: Entries = { ...a }
  for (const [k, e] of Object.entries(b)) if (!out[k] || e.t > out[k].t) out[k] = e
  return out
}

export function fromEntries(entries: Entries): SyncData {
  const d: SyncData = { habits: [], log: {}, chains: [], aspirations: [], doneSteps: {}, timers: {} }
  const items: Record<ListKind, Map<string, unknown>> = { habit: new Map(), chain: new Map(), goal: new Map() }
  const order: Partial<Record<ListKind, string[]>> = {}
  for (const k of Object.keys(entries).sort()) {
    const v = entries[k].v
    if (v === null) continue
    const i = k.indexOf(":")
    const kind = k.slice(0, i)
    const rest = k.slice(i + 1)
    if (kind in lists) items[kind as ListKind].set(rest, v)
    else if (kind === "order") order[rest as ListKind] = v as string[]
    else if (kind === "steps") d.doneSteps[rest] = v as string[]
    else if (kind === "timer") d.timers[rest] = v as number
    else if (kind === "log") {
      const j = rest.lastIndexOf(":")
      const id = rest.slice(0, j)
      ;(d.log[id] ??= {})[rest.slice(j + 1)] = v as Entry
    }
  }
  for (const kind of Object.keys(lists) as ListKind[]) {
    const map = items[kind]
    const ids = [...(order[kind] ?? []).filter((id) => map.has(id)), ...[...map.keys()].filter((id) => !order[kind]?.includes(id))]
    ;(d[lists[kind]] as (Habit | Chain | Aspiration)[]) = ids.map((id) => map.get(id) as Habit & Chain & Aspiration)
  }
  return d
}

/** Query and fragment params of an auth redirect URL. */
export function authParams(url: string): Record<string, string> {
  const out: Record<string, string> = {}
  const tail = url.split(/[?#]/).slice(1).join("&")
  for (const pair of tail.split("&")) {
    if (!pair) continue
    const [k, ...v] = pair.split("=")
    out[decodeURIComponent(k)] = decodeURIComponent(v.join("="))
  }
  return out
}
