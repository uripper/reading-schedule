/** Due habits, running timers, chains, plans, and habits due later, each group folding the same way. */
import { collapse, tickStep } from "@oblomov/domain/app-state";
import { stepLabel } from "@oblomov/domain/chain";
import { byPlan } from "@oblomov/domain/plans";
import { isFinished } from "@oblomov/domain/progress";
import { isShown, nextDue } from "@oblomov/domain/schedule";
import type { Chain, Habit, Step } from "@oblomov/domain/types";
import type { Context } from "../context.ts";
import { button, h, heading } from "../dom.ts";
import { dayLabel } from "../ui/day-label.ts";
import { card } from "./today-card.ts";
import { summary, timers } from "./today-top.ts";

/** A group's heading: its title and how much is done; `isFinished` groups start folded. */
interface GroupHeading {
    readonly id: string;
    readonly title: string;
    readonly count: string;
    readonly spoken: string;
    readonly isFinished: boolean;
}

function isOpen(ctx: Context, group: GroupHeading): boolean {
    const { id, isFinished: finished } = group;
    if (ctx.groupCompletion.get(id) === false && finished) {
        ctx.peekGroups.add(id);
    }
    ctx.groupCompletion.set(id, finished);
    const folded = ctx.store.current().collapsed.includes(id);
    return ctx.peekGroups.has(id) || (!folded && !finished);
}

function groupParts(group: GroupHeading): HTMLElement[] {
    return [
        h("span", { class: "group-title" }, `${group.title} `),
        h("span", { class: "group-progress" }, group.count),
        h(
            "span",
            { class: "group-disclosure", "aria-hidden": "true" },
            h("span", { class: "icon icon-chevron-down" }),
        ),
    ];
}

/** A group that folds with a tap; finished groups fold for now, unfinished ones stay folded. */
function foldingGroup(
    ctx: Context,
    group: GroupHeading,
    body: () => HTMLElement[],
): HTMLElement {
    const open = isOpen(ctx, group);
    const toggle = button(
        `${group.title} ${group.count}`,
        () => {
            if (!group.isFinished) {
                ctx.store.commit((s) =>
                    collapse(s, { groupId: group.id, on: open }),
                );
                return;
            }
            if (open) {
                ctx.peekGroups.delete(group.id);
            } else {
                ctx.peekGroups.add(group.id);
            }
            ctx.refresh();
        },
        "btn btn-heading group-toggle",
    );
    toggle.replaceChildren(...groupParts(group));
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", group.spoken);
    const section = h("section", { class: "habit-group" }, toggle);
    if (open) {
        section.append(...body());
    }
    return section;
}

const finishedToday = (ctx: Context, habit: Habit): boolean =>
    isFinished(habit, ctx.store.current().log[habit.id] ?? {}, ctx.day);

function habitGroup(
    ctx: Context,
    input: { id: string; title: string; habits: Habit[] },
): HTMLElement {
    const { id, title, habits } = input;
    const done = habits.filter((habit) => finishedToday(ctx, habit)).length;
    return foldingGroup(
        ctx,
        {
            id,
            title,
            count: `${done}/${habits.length}`,
            spoken: `${title}, ${done} of ${habits.length} done`,
            isFinished: done === habits.length,
        },
        () =>
            habits
                .toSorted(
                    (a, b) =>
                        Number(finishedToday(ctx, a)) -
                        Number(finishedToday(ctx, b)),
                )
                .map((habit) => card(ctx, habit)),
    );
}

function noteStep(
    ctx: Context,
    step: Extract<Step, { type: "note" }>,
): HTMLElement {
    const checked =
        ctx.store.current().doneSteps[ctx.day]?.includes(step.id) ?? false;
    const note = button(
        step.text,
        () =>
            ctx.store.commit((s) =>
                tickStep(s, { day: ctx.day, stepId: step.id }),
            ),
        "btn stretch-toggle",
    );
    note.setAttribute("aria-pressed", String(checked));
    note.dataset.key = `step-${step.id}`;
    if (checked) {
        note.prepend(
            h("span", { class: "icon icon-check", "aria-hidden": "true" }),
        );
    }
    return note;
}

/** A chain's steps that show today: its notes, and its habits due today. */
function chainSteps(ctx: Context, item: Chain): Step[] {
    const state = ctx.store.current();
    return item.steps.filter((step) => {
        if (step.type === "note") {
            return true;
        }
        const habit = state.habits.find((h) => h.id === step.habitId);
        return (
            habit &&
            !habit.archived &&
            isShown(habit, ctx.day, state.log[habit.id] ?? {})
        );
    });
}

function isStepDone(ctx: Context, step: Step): boolean {
    const state = ctx.store.current();
    if (step.type === "note") {
        return state.doneSteps[ctx.day]?.includes(step.id) ?? false;
    }
    const habit = state.habits.find((h) => h.id === step.habitId);
    return habit ? finishedToday(ctx, habit) : false;
}

function chainStepElement(
    ctx: Context,
    step: Step,
    habits: Habit[],
): HTMLElement {
    if (step.type === "note") {
        return noteStep(ctx, step);
    }
    const habit = habits.find((item) => item.id === step.habitId);
    return habit ? card(ctx, habit) : h("p", {}, stepLabel(step, habits));
}

function chain(ctx: Context, item: Chain): HTMLElement {
    const steps = chainSteps(ctx, item);
    const done = steps.filter((step) => isStepDone(ctx, step)).length;
    const state = ctx.store.current();
    const edit = button(
        "Edit chain",
        () => ctx.go(`/chain/${item.id}`),
        "btn btn-quiet",
    );
    edit.setAttribute("aria-label", `Edit ${item.name}`);
    return foldingGroup(
        ctx,
        {
            id: item.id,
            title: item.name,
            count: `${done}/${steps.length}`,
            spoken: `${item.name}, ${done} of ${steps.length} done`,
            isFinished: done === steps.length,
        },
        () => [
            ...steps.map((step) => chainStepElement(ctx, step, state.habits)),
            edit,
        ],
    );
}

function inAnyChain(ctx: Context): Set<string> {
    return new Set(
        ctx.store
            .current()
            .chains.flatMap((c) =>
                c.steps.flatMap((step) =>
                    step.type === "habit" ? [step.habitId] : [],
                ),
            ),
    );
}

function planGroups(ctx: Context): HTMLElement[] {
    const state = ctx.store.current();
    const inChain = inAnyChain(ctx);
    const active = state.habits.filter(
        (habit) =>
            !habit.archived &&
            !inChain.has(habit.id) &&
            isShown(habit, ctx.day, state.log[habit.id] ?? {}),
    );
    return byPlan(active, state.aspirations).map((item) =>
        habitGroup(ctx, {
            id: item.plan?.id ?? "none",
            title: item.plan?.text ?? "No plan",
            habits: item.habits,
        }),
    );
}

function nextDueLabel(ctx: Context, habit: Habit): string {
    const due = nextDue(
        habit,
        ctx.day,
        ctx.store.current().log[habit.id] ?? {},
    );
    return due ? dayLabel(due, ctx.day) : "—";
}

function laterGroup(ctx: Context): HTMLElement | null {
    const state = ctx.store.current();
    const later = state.habits.filter(
        (habit) =>
            !habit.archived &&
            !isShown(habit, ctx.day, state.log[habit.id] ?? {}),
    );
    if (!later.length) {
        return null;
    }
    return foldingGroup(
        ctx,
        {
            id: "later",
            title: "Not today",
            count: String(later.length),
            spoken: `Not today, ${later.length}`,
            isFinished: true,
        },
        () =>
            later.map((habit) =>
                h(
                    "p",
                    { class: "list-row" },
                    `${habit.name} · Next: ${nextDueLabel(ctx, habit)}`,
                ),
            ),
    );
}

export function todayScreen(ctx: Context): HTMLElement {
    const state = ctx.store.current();
    const section = h(
        "section",
        { class: "screen today" },
        heading("Today"),
        ...summary(ctx),
        ...timers(ctx),
        ...state.chains.map((item) => chain(ctx, item)),
        ...planGroups(ctx),
    );
    const later = laterGroup(ctx);
    if (later) {
        section.append(later);
    }
    if (!state.habits.length) {
        section.append(
            h(
                "p",
                { class: "empty" },
                "No habits yet. For example: After I brush my teeth, I will floss one tooth.",
            ),
        );
    }
    section.append(
        button("Add a habit", () => ctx.go("/habit/edit"), "btn btn-primary"),
    );
    return section;
}
