/** Goals and their behavior focus maps. */
import {
    deleteAspiration,
    fileUnderPlan,
    saveAspiration,
} from "@oblomov/domain/app-state";
import { planOf } from "@oblomov/domain/plans";
import type { Aspiration } from "@oblomov/domain/types";
import type { Context } from "../context.ts";
import { button, h, heading } from "../dom.ts";
import { focusMap, saveBehaviors, selectedBehavior } from "./plan-focus.ts";

function addInput(
    label: string,
    placeholder: string,
    onAdd: (text: string) => void,
): HTMLElement {
    const input = h("input", {
        type: "text",
        name: label === "Add goal" ? "goal" : "behavior",
        placeholder,
        "aria-label": label,
    });
    const add = () => {
        const text = input.value.trim();
        if (text) {
            onAdd(text);
            input.value = "";
        }
    };
    input.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
            event.preventDefault();
            add();
        }
    });
    const addButton = button("+", add, "btn btn-primary plan-add-button");
    addButton.setAttribute("aria-label", label);
    return h("div", { class: "plan-add-row" }, input, addButton);
}

function existingHabit(ctx: Context, goal: Aspiration): HTMLElement | null {
    const state = ctx.store.current();
    const unfiled = state.habits.filter(
        (habit) => !habit.archived && !planOf(habit.id, state.aspirations),
    );
    if (!unfiled.length) {
        return null;
    }
    const select = h(
        "select",
        { "aria-label": `Add a habit to ${goal.text}` },
        h("option", { value: "" }, "Add a habit you already have"),
        ...unfiled.map((habit) => h("option", { value: habit.id }, habit.name)),
    );
    select.addEventListener("change", () => {
        if (select.value) {
            ctx.store.commit((current) =>
                fileUnderPlan(current, {
                    habitId: select.value,
                    planId: goal.id,
                    newBehaviorId: ctx.newId(),
                }),
            );
        }
    });
    return select;
}

function goalCard(ctx: Context, goal: Aspiration): HTMLElement {
    const card = h("article", {
        class: "item plan-goal",
        "data-goal-id": goal.id,
    });
    card.append(
        h(
            "div",
            { class: "plan-goal-heading" },
            h("h2", {}, goal.text),
            button(
                "Delete goal",
                () =>
                    ctx.confirm(
                        `Delete ${goal.text}? Its habits stay under No plan.`,
                        () =>
                            ctx.store.commit((state) =>
                                deleteAspiration(state, goal.id),
                            ),
                    ),
                "btn btn-quiet btn-danger",
            ),
        ),
    );
    card.append(
        addInput("Add behavior", "A behavior that could help", (text) =>
            saveBehaviors(ctx, goal, [
                ...goal.behaviors,
                { id: ctx.newId(), text, impact: null, ease: null },
            ]),
        ),
    );
    const existing = existingHabit(ctx, goal);
    if (existing) {
        card.append(existing);
    }
    if (goal.behaviors.length) {
        card.append(focusMap(ctx, goal));
    }
    const selected = selectedBehavior(ctx, goal);
    if (selected) {
        card.append(selected);
    }
    return card;
}

export function planScreen(ctx: Context): HTMLElement {
    const state = ctx.store.current();
    const screen = h(
        "section",
        { class: "screen plan-screen" },
        heading("Plan"),
    );
    screen.append(
        h(
            "p",
            { class: "plan-instructions" },
            "Write a goal. List behaviors that could help you reach it. Tap each behavior to rate it, then make habits from the ones with big impact that are easy.",
        ),
    );
    screen.append(
        addInput("Add goal", "Goal, e.g. Sleep better", (text) =>
            ctx.store.commit((current) =>
                saveAspiration(current, {
                    id: ctx.newId(),
                    text,
                    behaviors: [],
                }),
            ),
        ),
    );
    screen.append(
        ...state.aspirations.toReversed().map((goal) => goalCard(ctx, goal)),
    );
    return screen;
}
