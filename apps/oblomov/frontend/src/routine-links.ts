import type { AppState } from "@oblomov/domain/app-state";
/** Translate plans and anchor links between the UI and the synced records. */
import { today } from "@oblomov/domain/dates";
import type { Behavior, Chain, Step } from "@oblomov/domain/types";

type Idea = {
    id?: string;
    text: string;
    impact: number | null;
    fit: number | null;
    h?: number;
};
type Anchor = { i: number; cue?: string; from?: number; pearl?: boolean };
type Plan = { id?: string; name: string; ideas: Idea[] };
type Snapshot = { name: string; steps: Anchor[]; until: number };
type Group = { id?: string; name: string; steps: Anchor[]; past?: Snapshot[] };
type SavedChain = Chain & { past?: Array<Chain & { until: string }> };
type LinkedStep = Extract<Step, { type: "habit" }> & {
    source?: string;
    cue?: string;
    pearl?: boolean;
};
export interface Links {
    chains: Group[];
    plans: Plan[];
}
const score = (value: string | null, positive: string) =>
    value === null ? null : Number(value === positive);

function stepSource(linked: LinkedStep, index: Map<string, number>) {
    return linked.source ? index.get(linked.source) : undefined;
}
function anchorText(
    linked: LinkedStep,
    prev: Step | undefined,
    anchor: string | undefined,
) {
    const note = prev?.type === "note" ? prev.text : undefined;
    return linked.cue ?? note ?? "I " + (anchor ?? "");
}
function anchors(state: AppState, chain: Chain) {
    const rows: Anchor[] = [];
    const index = new Map(state.habits.map((h, i) => [h.id, i]));
    for (const [j, step] of chain.steps.entries()) {
        if (step.type !== "habit") {
            continue;
        }

        const i = index.get(step.habitId);
        if (i === undefined) {
            continue;
        }
        const prev = chain.steps[j - 1];
        const from = stepSource(step, index);
        const habit = state.habits[i];
        const linked: LinkedStep = step;
        const cue = anchorText(linked, prev, habit?.anchor);
        rows.push({ i, from, cue, pearl: linked.pearl ?? habit?.pearl });
    }
    return rows;
}
function historyOf(state: AppState, c: SavedChain) {
    return (c.past ?? []).map((version) => ({
        name: version.name,
        steps: anchors(state, version),
        until: Date.parse(version.until) / 86400000,
    }));
}
export function readLinks(state: AppState): Links {
    const index = new Map(state.habits.map((h, i) => [h.id, i]));
    const chains = state.chains
        .map((c) => ({
            id: c.id,
            name: c.name,
            steps: anchors(state, c),
            past: historyOf(state, c),
        }))
        .filter((g) => g.steps.length);
    const plans = state.aspirations.map((p) => ({
        id: p.id,
        name: p.text,
        ideas: p.behaviors.map((b) => ({
            id: b.id,
            text: b.text,
            impact: score(b.impact, "high"),
            fit: score(b.ease, "easy"),
            h: b.habitId ? index.get(b.habitId) : undefined,
        })),
    }));
    return { chains, plans };
}
function identifier(item: { id?: string }) {
    item.id ??= crypto.randomUUID();
    return item.id;
}
function saveIdea(state: AppState, b: Idea): Behavior {
    const impact = b.impact ? "high" : "low";
    const ease = b.fit ? "easy" : "hard";
    return {
        id: identifier(b),
        text: b.text,
        impact: b.impact === null ? null : impact,
        ease: b.fit === null ? null : ease,
        habitId: b.h === undefined ? undefined : state.habits[b.h]?.id,
    };
}
function toStep(state: AppState, a: Anchor, previous: Step[]): LinkedStep {
    const habitId = state.habits[a.i]?.id;
    if (!habitId) {
        throw new Error("Missing habit in chain");
    }
    const step = previous.find(
        (s) => s.type === "habit" && s.habitId === habitId,
    );
    return {
        id: step?.id ?? crypto.randomUUID(),
        type: "habit",
        habitId,
        source: a.from === undefined ? undefined : state.habits[a.from]?.id,
        cue: a.cue,
        pearl: a.pearl,
    };
}
function previousVersions(old: SavedChain | undefined, next: Chain) {
    if (!old) {
        return [{ ...next, steps: [], until: today() }];
    }
    const past = old.past ?? [];
    const date = today();
    if (past.at(-1)?.until === date) {
        return past;
    }
    if (
        old.name === next.name &&
        JSON.stringify(old.steps) === JSON.stringify(next.steps)
    ) {
        return past;
    }
    return [
        ...past,
        {
            id: next.id,
            name: old.name,
            steps: old.steps,
            until: date,
        },
    ];
}
function saveChain(state: AppState, g: Group): SavedChain {
    const id = identifier(g);
    const old = state.chains.find((c) => c.id === id);
    const previous = old?.steps ?? [];
    const steps: Step[] = g.steps.map((a) => toStep(state, a, previous));
    for (const [i, s] of previous.entries()) {
        if (s.type === "note") {
            steps.splice(i, 0, s);
        }
    }
    const chain = { id, name: g.name, steps };
    const saved = { ...chain, past: previousVersions(old, chain) };
    g.past = historyOf(state, saved);
    return saved;
}
export function saveLinks(state: AppState, links: Links) {
    const chains = links.chains.map((c) => saveChain(state, c));
    for (const c of state.chains) {
        if (c.steps.every((s) => s.type === "note")) {
            chains.push(c);
        }
    }
    const aspirations = links.plans.map((p) => ({
        id: identifier(p),
        text: p.name,
        behaviors: p.ideas.map((b) => saveIdea(state, b)),
    }));
    return { chains, aspirations };
}
