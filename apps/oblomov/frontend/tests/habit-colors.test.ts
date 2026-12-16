/** UI designer: a finished habit's color must stand out from the app's own plum. */
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vite-plus/test";
import { empty, mount } from "./helpers/app.ts";

afterEach(() => {
    document.body.innerHTML = "";
});

const MIN_HUE_DISTANCE = 30;

function hue(hex: string): number {
    const [r, g, b] = [1, 3, 5].map(
        (i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255,
    ) as [number, number, number];
    const max = Math.max(r, g, b);
    const span = max - Math.min(r, g, b);
    if (span === 0) {
        return 0;
    }
    const sector = (): number => {
        if (max === r) {
            return ((g - b) / span) % 6;
        }
        return max === g ? (b - r) / span + 2 : (r - g) / span + 4;
    };
    return (sector() * 60 + 360) % 360;
}

const appHue = hue(
    /--color-plum-600:\s*(#[0-9a-f]{6})/iu.exec(
        readFileSync(
            path.join(import.meta.dirname, "..", "styles/palette.css"),
            "utf8",
        ),
    )?.[1] ?? "",
);

describe("UI designer: habit colors", () => {
    it("offers only colors whose hue is clearly apart from the app's background", () => {
        mount("#/habit/edit", empty);
        const offered = [
            ...document.querySelectorAll<HTMLInputElement>(
                'input[name="color"]',
            ),
        ].map((input) => input.value);
        expect(offered.length).toBeGreaterThan(3);
        const close = offered.filter((color) => {
            const distance = Math.abs(hue(color) - appHue);
            return Math.min(distance, 360 - distance) < MIN_HUE_DISTANCE;
        });
        expect(close).toEqual([]);
    });

    it("still chooses a color for a new habit", () => {
        mount("#/habit/edit", empty);
        expect(
            document.querySelector<HTMLInputElement>(
                'input[name="color"]:checked',
            ),
        ).not.toBeNull();
    });
});
