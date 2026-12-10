/** Chain list and ordered step editor. */
import { deleteChain, saveChain } from "@oblomov/domain/app-state";
import type { Chain, Step } from "@oblomov/domain/types";
import type { Context } from "../context.ts";
import { button, field, h, heading } from "../dom.ts";

export function chainsScreen(ctx: Context): HTMLElement {
    const state = ctx.store.current();
    const section = h("section", { class: "screen" }, heading("Chains"));
    section.append(
        h(
            "p",
            { class: "empty" },
            "Put habits and untracked steps in the order you do them.",
        ),
    );
    for (const chain of state.chains) {
        section.append(
            button(
                `${chain.name} · ${chain.steps.length} steps`,
                () => ctx.go(`/chain/${chain.id}`),
                "btn list-row",
            ),
        );
    }
    section.append(
        button("Add a chain", () => ctx.go(`/chain/new`), "btn btn-primary"),
    );
    return section;
}

/** One step in the editor; `changed` saves the chain with new steps (and the name as typed). */
interface StepRow {
    readonly chain: Chain;
    readonly step: Step;
    readonly index: number;
    readonly changed: (steps: Step[]) => void;
}

/** A button that names the step it acts on, for screen readers ("Move Make coffee up"). */
function stepAction(
    label: { readonly text: string; readonly spoken: string },
    action: () => void,
    className = "btn btn-quiet",
): HTMLButtonElement {
    const control = button(label.text, action, className);
    control.setAttribute("aria-label", label.spoken);
    return control;
}

function stepRow(ctx: Context, row: StepRow): HTMLElement {
    const { chain, step, index, changed } = row;
    const label =
        step.type === "note"
            ? step.text
            : (ctx.store.current().habits.find((h) => h.id === step.habitId)
                  ?.name ?? "Habit removed");
    const move = (offset: number) => {
        const steps = [...chain.steps];
        const swap = steps[index + offset];
        if (!swap) {
            return;
        }
        steps[index + offset] = step;
        steps[index] = swap;
        changed(steps);
    };
    return h(
        "div",
        { class: "list-row" },
        h("span", {}, label),
        stepAction({ text: "Move up", spoken: `Move ${label} up` }, () =>
            move(-1),
        ),
        stepAction({ text: "Move down", spoken: `Move ${label} down` }, () =>
            move(1),
        ),
        stepAction(
            { text: "Remove", spoken: `Remove ${label}` },
            () => changed(chain.steps.filter((s) => s.id !== step.id)),
            "btn btn-quiet btn-danger",
        ),
    );
}

export function chainScreen(ctx: Context, id: string): HTMLElement {
    const saved = ctx.store.current().chains.find((c) => c.id === id);
    const chain = saved ?? { id: ctx.newId(), name: "", steps: [] };
    const section = h(
        "section",
        { class: "screen" },
        heading(saved ? "Edit chain" : "New chain"),
    );
    const name = field("Name", "name", chain.name);
    const nameInput = name.querySelector("input");
    const addStep = (step: Step) => {
        ctx.store.commit((state) =>
            saveChain(state, {
                ...chain,
                name: nameInput?.value ?? chain.name,
                steps: [...chain.steps, step],
            }),
        );
        if (!saved) {
            ctx.go(`/chain/${chain.id}`);
        }
    };
    section.append(name);
    const changed = (steps: Step[]) =>
        ctx.store.commit((s) =>
            saveChain(s, {
                ...chain,
                name: nameInput?.value ?? chain.name,
                steps,
            }),
        );
    for (const [index, step] of chain.steps.entries()) {
        section.append(stepRow(ctx, { chain, step, index, changed }));
    }
    const addHabit = h(
        "select",
        { "aria-label": "Add habit" },
        h("option", { value: "" }, "Choose a habit"),
        ...ctx.store
            .current()
            .habits.filter((h) => !h.archived)
            .map((h) => hOption(h.id, h.name)),
    );
    section.append(
        h(
            "div",
            { class: "action-row" },
            addHabit,
            button("Add habit", () => {
                if (addHabit.value) {
                    addStep({
                        id: ctx.newId(),
                        type: "habit",
                        habitId: addHabit.value,
                    });
                }
            }),
        ),
    );
    const note = field("Note step", "note", "");
    section.append(
        note,
        button("Add note step", () => {
            const text = note.querySelector("input")?.value.trim() ?? "";
            if (text) {
                addStep({ id: ctx.newId(), type: "note", text });
            }
        }),
    );
    section.append(
        button(
            "Save",
            () => {
                const text = nameInput?.value.trim() ?? "";
                if (!text) {
                    ctx.announce("Enter a chain name.");
                    return;
                }
                ctx.store.commit((s) => saveChain(s, { ...chain, name: text }));
                ctx.go("/chains");
            },
            "btn btn-primary",
        ),
    );
    if (saved) {
        section.append(
            button(
                "Delete chain",
                () =>
                    ctx.confirm(
                        "Delete this chain?",
                        () => {
                            ctx.store.commit((s) => deleteChain(s, chain.id));
                            ctx.go("/chains");
                        },
                        "Delete",
                    ),
                "btn btn-danger",
            ),
        );
    }
    return section;
}

const hOption = (value: string, label: string): HTMLOptionElement =>
    h("option", { value }, label);
