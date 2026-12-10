/** Goals and their behavior focus maps. */
import {
    deleteAspiration,
    fileUnderPlan,
    saveAspiration,
} from "@oblomov/domain/app-state";
import { quadrant } from "@oblomov/domain/focus";
import { planOf } from "@oblomov/domain/plans";
import type { Aspiration, Behavior } from "@oblomov/domain/types";
import type { Context } from "../context.ts";
import { button, h, heading } from "../dom.ts";

const quadrants = [
    "Big impact · easy",
    "Big impact · hard",
    "Small impact · easy",
    "Small impact · hard",
];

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

function saveBehaviors(
    ctx: Context,
    goal: Aspiration,
    behaviors: Behavior[],
): void {
    ctx.store.commit((state) => saveAspiration(state, { ...goal, behaviors }));
}

function behaviorChip(ctx: Context, behavior: Behavior): HTMLElement {
    const linked = ctx.store
        .current()
        .habits.some((habit) => habit.id === behavior.habitId);
    const selected = ctx.selectedBehaviorId === behavior.id;
    const chip = button(
        `${linked ? "✓ " : ""}${behavior.text}`,
        () => ctx.selectBehavior(selected ? null : behavior.id),
        selected ? "btn plan-behavior is-selected" : "btn plan-behavior",
    );
    chip.setAttribute("aria-pressed", String(selected));
    return chip;
}

function focusMap(ctx: Context, goal: Aspiration): HTMLElement {
    const map = h("div", { class: "goal-focus-map" });
    const unrated = goal.behaviors.filter((behavior) => quadrant(behavior) < 0);
    if (unrated.length) {
        map.append(
            h(
                "section",
                { class: "focus-unrated", "data-quadrant": "unrated" },
                h("h3", {}, "Not rated"),
                h(
                    "div",
                    { class: "behavior-chips" },
                    ...unrated.map((behavior) => behaviorChip(ctx, behavior)),
                ),
            ),
        );
    }
    const grid = h("div", { class: "focus-grid" });
    for (const [index, label] of quadrants.entries()) {
        const cell = h(
            "section",
            {
                class:
                    index === 0 ? "focus-cell focus-recommended" : "focus-cell",
                "data-quadrant": index,
            },
            h("h3", {}, label),
        );
        cell.append(
            h(
                "div",
                { class: "behavior-chips" },
                ...goal.behaviors
                    .filter((behavior) => quadrant(behavior) === index)
                    .map((behavior) => behaviorChip(ctx, behavior)),
            ),
        );
        grid.append(cell);
    }
    map.append(grid);
    return map;
}

function ratingButton(
    ctx: Context,
    selection: { goal: Aspiration; behavior: Behavior },
    input: { label: string; field: "impact" | "ease"; value: string },
): HTMLButtonElement {
    const { goal, behavior } = selection;
    const active = behavior[input.field] === input.value;
    const control = button(
        input.label,
        () =>
            saveBehaviors(
                ctx,
                goal,
                goal.behaviors.map((item) =>
                    item.id === behavior.id
                        ? { ...item, [input.field]: input.value }
                        : item,
                ),
            ),
        active ? "btn btn-secondary" : "btn",
    );
    control.setAttribute("aria-pressed", String(active));
    return control;
}

function selectedBehavior(ctx: Context, goal: Aspiration): HTMLElement | null {
    const behavior = goal.behaviors.find(
        (item) => item.id === ctx.selectedBehaviorId,
    );
    if (!behavior) {
        return null;
    }
    const panel = h(
        "section",
        { class: "plan-selection", "aria-label": `Rate ${behavior.text}` },
        h("h3", {}, behavior.text),
    );
    const selection = { goal, behavior };
    panel.append(
        h(
            "div",
            { class: "segmented" },
            ratingButton(ctx, selection, {
                label: "Big impact",
                field: "impact",
                value: "high",
            }),
            ratingButton(ctx, selection, {
                label: "Small impact",
                field: "impact",
                value: "low",
            }),
        ),
    );
    panel.append(
        h(
            "div",
            { class: "segmented" },
            ratingButton(ctx, selection, {
                label: "Easy",
                field: "ease",
                value: "easy",
            }),
            ratingButton(ctx, selection, {
                label: "Hard",
                field: "ease",
                value: "hard",
            }),
        ),
    );
    panel.append(behaviorActions(ctx, goal, behavior));
    return panel;
}

function behaviorActions(
    ctx: Context,
    goal: Aspiration,
    behavior: Behavior,
): HTMLElement {
    const habit = ctx.store
        .current()
        .habits.find((item) => item.id === behavior.habitId);
    const primary = habit
        ? button(
              "Open habit",
              () => ctx.go(`/habit/${habit.id}`),
              "btn btn-primary",
          )
        : button(
              "Make habit",
              () =>
                  ctx.go(
                      `/habit/edit?name=${encodeURIComponent(behavior.text)}&from=${goal.id}:${behavior.id}`,
                  ),
              "btn btn-primary",
          );
    const remove = () => {
        saveBehaviors(
            ctx,
            goal,
            goal.behaviors.filter((item) => item.id !== behavior.id),
        );
        ctx.selectBehavior(null);
    };
    const askRemove = () => {
        if (habit) {
            ctx.confirm(
                `Remove ${behavior.text}? The habit stays under No plan.`,
                remove,
            );
        } else {
            remove();
        }
    };
    return h(
        "div",
        { class: "action-row" },
        primary,
        button("Remove", askRemove, "btn btn-quiet btn-danger"),
    );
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
