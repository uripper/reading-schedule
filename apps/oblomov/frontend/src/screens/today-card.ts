/** One habit on Today: its name as the heading, its recipe, whether it's done, its badges, and its control. */
import { recipeOf } from "@oblomov/domain/chain";
import { isFinished } from "@oblomov/domain/progress";
import type { Habit } from "@oblomov/domain/types";
import type { Context } from "../context.ts";
import { button, h } from "../dom.ts";
import { isHabitColor } from "../ui/colors.ts";
import { control } from "../ui/control.ts";
import { badges } from "./today-badges.ts";

const doneMark = (): HTMLElement =>
    h(
        "span",
        { class: "done-mark" },
        h("span", { class: "icon icon-check", "aria-hidden": "true" }),
        "Done",
    );

export function card(ctx: Context, habit: Habit): HTMLElement {
    const state = ctx.store.current();
    const isDone = isFinished(habit, state.log[habit.id] ?? {}, ctx.day);
    const card = h("article", { class: "item habit-card" });
    if (isDone) {
        card.classList.add("is-finished");
        if (isHabitColor(habit.color)) {
            card.style.setProperty("--habit-color", habit.color);
        }
    }
    const name = button(
        habit.name,
        () => ctx.go(`/habit/${habit.id}`),
        "btn btn-quiet btn-heading",
    );
    name.setAttribute("aria-label", `Open ${habit.name}`);
    const heading = h(
        "div",
        { class: "habit-card-heading" },
        h("h3", {}, name),
        ...(isDone ? [doneMark()] : []),
    );
    const details = h("div", { class: "habit-details" }, heading);
    const sentence = recipeOf(habit, state.chains, state.habits);
    if (sentence) {
        details.append(h("p", { class: "habit-recipe" }, sentence));
    }
    details.append(badges(ctx, habit));
    const actions =
        ctx.tinyDay === ctx.day && isDone && habit.levels.length > 1
            ? button("View habit", () => ctx.go("/habit/" + habit.id))
            : control({ ctx, habit, day: ctx.day });
    const focus = button(
        "Focus",
        () => {
            ctx.focusedHabit = habit.id;
            ctx.refresh();
            const panel =
                document.querySelector<HTMLElement>(".routine-focus h2");
            panel?.focus();
            panel?.scrollIntoView?.({ block: "center" });
        },
        "btn btn-quiet",
    );
    focus.setAttribute("aria-label", "Focus " + habit.name);
    card.append(
        details,
        focus,
        h("div", { class: "habit-card-actions" }, actions),
    );
    return card;
}
