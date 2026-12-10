import { readFileSync } from "node:fs";
import path from "node:path";
/** Guards the text and edge contrast of every pairing the interface is built from. */
import {
    contrastRatio,
    hexChannels,
    mixChannels,
} from "@dedalus/design-system/scripts/contrast.mjs";
import { describe, expect, it } from "vite-plus/test";

const PALETTE = readFileSync(
    path.join(import.meta.dirname, "..", "styles/palette.css"),
    "utf8",
);
const TOKENS = JSON.parse(
    readFileSync(
        path.join(import.meta.dirname, "..", "tokens/dtcg.tokens.json"),
        "utf8",
    ),
) as Record<string, { $root?: { $value: string }; $value?: string }>;

const ENHANCED = 7;
const ACTION = 6.5;
const TEXT = 4.5;
const EDGE = 3;

function color(name: string): number[] {
    const HEX = new RegExp(`--color-${name}: (#[0-9a-f]{6});`, "iu").exec(
        PALETTE,
    )?.[1];
    if (HEX === undefined) {
        throw new Error(`Missing palette color ${name}`);
    }
    return hexChannels(HEX);
}

/** A token mixed from two palette colors, as `color-mix(in srgb, a p%, b)`. */
function mixed(token: string): number[] {
    const VALUE = TOKENS[token]?.$root?.$value ?? "";
    const MIX = /--color-([\w-]+)\) ([\d.]+)%, var\(--color-([\w-]+)\)/u.exec(
        VALUE,
    );
    if (!MIX?.[1] || !MIX[2] || !MIX[3]) {
        throw new Error(`${token} is not a two-color mix: ${VALUE}`);
    }
    return mixChannels(color(MIX[1]), color(MIX[3]), Number(MIX[2]) / 100);
}

function expectContrast(text: string, fill: number[], minimum: number): void {
    const RATIO = contrastRatio(color(text), fill);
    expect(RATIO, `${text} is ${RATIO.toFixed(2)}:1`).toBeGreaterThanOrEqual(
        minimum,
    );
}

describe("palette", () => {
    it("stays one hue apart from danger", () => {
        const NAMES = [...PALETTE.matchAll(/--color-([\w-]+):/gu)].map(
            (m) => m[1],
        );
        expect(NAMES.filter((name) => !name?.startsWith("teal-"))).toEqual([
            "coral",
        ]);
    });

    it("text reads on the page and on an item", () => {
        for (const FILL of [color("teal-900"), mixed("surface")]) {
            expectContrast("teal-50", FILL, ENHANCED);
            expectContrast("teal-200", FILL, ENHANCED);
            expectContrast("teal-bright", FILL, TEXT);
            expectContrast("coral", FILL, TEXT);
            expectContrast("teal-500", FILL, EDGE);
        }
    });

    it("text and edges read on a raised control", () => {
        const FILL = mixed("raised");
        expectContrast("teal-50", FILL, ENHANCED);
        expectContrast("teal-200", FILL, TEXT);
        expectContrast("teal-500", FILL, EDGE);
        expectContrast("teal-bright", FILL, EDGE);
    });

    it("action labels read on every button fill", () => {
        for (const FILL of ["teal-bright", "teal-brighter", "coral"]) {
            expectContrast("teal-900", color(FILL), ACTION);
        }
        for (const FILL of ["teal-200", "teal-50"]) {
            expectContrast("teal-900", color(FILL), ENHANCED);
        }
    });
});
