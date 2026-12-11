/** A number with its label underneath, as on Stats and a habit's page. */
import { h } from "../dom.ts";

export const statTile = (value: string, label: string): HTMLElement =>
    h(
        "div",
        { class: "item stat-tile" },
        h("strong", {}, value),
        h("span", {}, label),
    );
