/** Chain list and ordered step editor. */
import { deleteChain, saveChain } from "@oblomov/domain/app-state";
import { recipeOf } from "@oblomov/domain/chain";
import type { Chain, Habit, Step } from "@oblomov/domain/types";
import type { Context } from "../context.ts";
import { button, h, heading, typedField } from "../dom.ts";

export function chainsScreen(ctx: Context): HTMLElement {
    const state = ctx.store.current();
    const section = h("section", { class: "screen" }, heading("Chains"));
    section.append(
        h(
            "p",
            { class: "empty" },
            "Put habits and other steps, like Make coffee, in the order you do them.",
        ),
    );
    for (const chain of state.chains) {
        const steps = chain.steps
            .map((step) => stepName(step, state.habits))
            .join(", ");
        section.append(
            button(
                steps ? `${chain.name} · ${steps}` : chain.name,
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

/** What a step is called: its own words for a note, its habit's name for a habit. */
function stepName(step: Step, habits: readonly Habit[]): string {
    return step.type === "note"
        ? step.text
        : (habits.find((habit) => habit.id === step.habitId)?.name ??
              "Habit removed");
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

function disabledIf(
    isDisabled: boolean,
    control: HTMLButtonElement,
): HTMLButtonElement {
    control.disabled = isDisabled;
    return control;
}

/** A pick list of habits not already in the chain; picking one adds it. */
function habitPicker(
    ctx: Context,
    chain: Chain,
    addStep: (step: Step) => void,
): HTMLSelectElement {
    const inChain = new Set(
        chain.steps.flatMap((s) => (s.type === "habit" ? [s.habitId] : [])),
    );
    const picker = h(
        "select",
        { "aria-label": "Add habit" },
        h("option", { value: "" }, "Add a habit…"),
        ...ctx.store
            .current()
            .habits.filter((h) => !h.archived && !inChain.has(h.id))
            .map((h) => hOption(h.id, h.name)),
    );
    picker.addEventListener("change", () => {
        if (picker.value) {
            addStep({ id: ctx.newId(), type: "habit", habitId: picker.value });
        }
    });
    return picker;
}

function stepRow(ctx: Context, row: StepRow): HTMLElement {
    const { chain, step, index, changed } = row;
    const isFirst = index === 0;
    const isLast = index === chain.steps.length - 1;
    const { habits, chains } = ctx.store.current();
    const label = stepName(step, habits);
    const habit =
        step.type === "habit"
            ? habits.find((h) => h.id === step.habitId)
            : undefined;
    const recipe = habit ? recipeOf(habit, chains, habits) : "";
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
        "li",
        { class: "list-row chain-step" },
        h(
            "div",
            { class: "chain-step-text" },
            h("span", {}, label),
            recipe ? h("small", { class: "field-hint" }, recipe) : "",
        ),
        disabledIf(
            isFirst,
            stepAction({ text: "Move up", spoken: `Move ${label} up` }, () =>
                move(-1),
            ),
        ),
        disabledIf(
            isLast,
            stepAction(
                { text: "Move down", spoken: `Move ${label} down` },
                () => move(1),
            ),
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
    const name = typedField("Name", "name", {
        value: chain.name,
        type: "text",
        placeholder: "e.g. Morning",
    });
    const nameInput = name.querySelector("input");
    const nameError = h("p", { class: "field-error", role: "alert" });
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
    section.append(
        name,
        nameError,
        h("p", { class: "empty" }, "Each habit's cue is the step before it."),
    );
    const changed = (steps: Step[]) =>
        ctx.store.commit((s) =>
            saveChain(s, {
                ...chain,
                name: nameInput?.value ?? chain.name,
                steps,
            }),
        );
    section.append(
        h(
            "ol",
            { class: "chain-step-list" },
            ...chain.steps.map((step, index) =>
                stepRow(ctx, { chain, step, index, changed }),
            ),
        ),
    );
    section.append(habitPicker(ctx, chain, addStep));
    const note = typedField("Other step", "note", {
        value: "",
        type: "text",
        placeholder: "e.g. Make coffee",
    });
    section.append(
        note,
        button("Add step", () => {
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
                    nameInput?.setAttribute("aria-invalid", "true");
                    nameError.textContent = "Enter a chain name.";
                    nameInput?.focus();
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
