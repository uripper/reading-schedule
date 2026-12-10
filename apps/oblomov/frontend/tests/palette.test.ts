import { readFileSync } from "node:fs";
import path from "node:path";
/** Guards the text and edge contrast of every pairing the interface is built from. */
import {
    contrastRatio,
    hexChannels,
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

function tokenColor(token: string): number[] {
    const VALUE = TOKENS[token]?.$root?.$value ?? TOKENS[token]?.$value ?? "";
    const NAME = /var\(--color-([\w-]+)\)/u.exec(VALUE)?.[1];
    if (!NAME) {
        throw new Error(`${token} is not a palette color: ${VALUE}`);
    }
    return color(NAME);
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
        for (const FILL of [tokenColor("background"), tokenColor("surface")]) {
            expectContrast("teal-50", FILL, ENHANCED);
            expectContrast("teal-200", FILL, TEXT);
            expectContrast("coral", FILL, TEXT);
            expectContrast("teal-500", FILL, EDGE);
        }
    });

    it("text and edges read on a raised control", () => {
        const FILL = tokenColor("raised");
        expectContrast("teal-50", FILL, ENHANCED);
        expectContrast("teal-200", FILL, TEXT);
        expectContrast("teal-500", FILL, EDGE);
    });

    it("action labels read on every button fill", () => {
        expectContrast("teal-900", color("teal-bright"), ACTION);
        expectContrast("teal-900", color("teal-brighter"), ACTION);
        expectContrast("teal-900", color("teal-200"), ENHANCED);
        expectContrast("teal-900", color("teal-brighter"), ENHANCED);
    });
});
