/** Derive flowers from stable habit ids and stitches from actual completion dates. */
import { shift } from "@oblomov/domain/dates";
import { isFinished, levelOn } from "@oblomov/domain/progress";
import type { Habit } from "@oblomov/domain/types";
import type { Context } from "../context.ts";
import { h } from "../dom.ts";
import { draw, type Plant } from "./embroidery.ts";

function plant(id: string, done: boolean): Plant {
    let seed = 2166136261;
    for (const letter of id) {
        seed = Math.imul(seed ^ letter.charCodeAt(0), 16777619) >>> 0;
    }
    const hue = [16, 175, 44, 334, 265, 202, 94, 27][seed % 8];
    return {
        s: seed,
        color: "hsl(" + hue + " 68% " + (64 + (seed % 13)) + "%)",
        done,
    };
}
export function ribbon(ctx: Context, habit?: Habit): HTMLElement {
    const canvas = h("canvas", {
        width: 1400,
        height: 840,
        "aria-hidden": "true",
    });
    const c = canvas.getContext("2d");
    if (c) {
        const state = ctx.store.current();
        const id = habit?.id ?? "";
        const log = state.log[id] ?? {};
        const dates = Array.from({ length: 28 }, (_, i) => i - 27).filter(
            (offset) => habit && isFinished(habit, log, shift(ctx.day, offset)),
        );
        draw(c, plant(id, dates.includes(0)), {
            peers: companions(ctx, id),
            dates,
            level: habit ? levelOn(habit, log, ctx.day) : 0,
        });
    }
    return h("div", { class: "embroidery" }, canvas);
}
function companions(ctx: Context, id: string): Plant[] {
    const state = ctx.store.current();
    const chain = state.chains.find((item) =>
        item.steps.some((step) => step.type === "habit" && step.habitId === id),
    );
    const peers: Plant[] = [];
    for (const step of chain?.steps ?? []) {
        if (step.type !== "habit" || step.habitId === id) {
            continue;
        }
        const peer = state.habits.find((item) => item.id === step.habitId);
        if (peer) {
            peers.push(
                plant(
                    peer.id,
                    isFinished(peer, state.log[peer.id] ?? {}, ctx.day),
                ),
            );
        }
        if (peers.length === 2) {
            break;
        }
    }
    return peers;
}
