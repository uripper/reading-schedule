/** Focus map and behavior rating controls. */
import { saveAspiration } from "@oblomov/domain/app-state";
import { quadrant } from "@oblomov/domain/focus";
import type { Aspiration, Behavior } from "@oblomov/domain/types";
import type { Context } from "../context.ts";
import { button, h, uniqueId } from "../dom.ts";

const quadrants = [
    "Big impact · easy",
    "Big impact · hard",
    "Small impact · easy",
    "Small impact · hard",
];

export function saveBehaviors(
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
        linked ? `${behavior.text} · habit` : behavior.text,
        () => ctx.selectBehavior(selected ? null : behavior.id),
        selected ? "btn plan-behavior is-selected" : "btn plan-behavior",
    );
    chip.setAttribute("aria-pressed", String(selected));
    return chip;
}

export function focusMap(ctx: Context, goal: Aspiration): HTMLElement {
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

/** A question shown above the rating buttons that answer it; the next group of buttons is labelled by it. */
function question(text: string): HTMLElement {
    return h(
        "p",
        { class: "field-label rating-question", id: uniqueId("question") },
        text,
    );
}

export function selectedBehavior(
    ctx: Context,
    goal: Aspiration,
): HTMLElement | null {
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
        question("How much would it help?"),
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
        question("How easy is it?"),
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
    for (const asked of panel.querySelectorAll(".rating-question")) {
        asked.nextElementSibling?.setAttribute("role", "group");
        asked.nextElementSibling?.setAttribute("aria-labelledby", asked.id);
    }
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
