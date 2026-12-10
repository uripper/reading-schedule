/** Guards the text contrast of every pairing the interface is built from. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const PALETTE_CSS = readFileSync(
    new URL("../styles/palette.css", import.meta.url),
    "utf8",
);
const BUTTON_CSS = readFileSync(
    new URL(
        import.meta
            .resolve("@dedalus/design-system/styles/components/button.css"),
    ),
    "utf8",
);
const TOKENS = JSON.parse(
    readFileSync(
        new URL("../tokens/dtcg.tokens.json", import.meta.url),
        "utf8",
    ),
);
const ENHANCED_CONTRAST = 7;
const ACTION_CONTRAST = 6.5;
const MIN_DISABLED_CONTRAST = 3;
const MIN_TEXT_CONTRAST = 4.5;
const MIN_LINE_CONTRAST = 3;
const MAX_CHANNEL = 255;
const CHANNEL_WEIGHTS = [0.2126, 0.7152, 0.0722];
const LUMINANCE_OFFSET = 0.05;

function channels(name) {
    const HEX = PALETTE_CSS.match(
        new RegExp(`--color-${name}: #([0-9a-f]{6});`, "iu"),
    )?.[1];
    assert.ok(HEX, `Missing palette color ${name}`);
    return Array.from(Buffer.from(HEX, "hex"), (byte) => byte / MAX_CHANNEL);
}

function linearize(channel) {
    if (channel <= 0.04045) {
        return channel / 12.92;
    }
    return ((channel + 0.055) / 1.055) ** 2.4;
}

function luminance(color) {
    return color.reduce(
        (value, channel, index) =>
            value + CHANNEL_WEIGHTS[index] * linearize(channel),
        0,
    );
}

function contrast(first, second) {
    const [DARK, LIGHT] = [luminance(first), luminance(second)].sort(
        (left, right) => left - right,
    );
    return (LIGHT + LUMINANCE_OFFSET) / (DARK + LUMINANCE_OFFSET);
}

function assertContrast(text, fill, minimum) {
    const RATIO = contrast(channels(text), channels(fill));
    assert.ok(RATIO >= minimum, `${text} on ${fill} is ${RATIO}:1`);
}

test("primary action labels read at rest and on hover", () => {
    for (const FILL of ["orchid", "blossom", "rose"]) {
        assertContrast("pine", FILL, ACTION_CONTRAST);
    }
});

/** Fades a color into what is behind it, as a disabled button does. */
function faded(name, behind, opacity) {
    const BEHIND = channels(behind);
    return channels(name).map(
        (channel, index) => channel * opacity + BEHIND[index] * (1 - opacity),
    );
}

test("disabled button labels stay legible", () => {
    const OPACITY = Number(
        BUTTON_CSS.match(/:disabled[^{]*\{\s*opacity: ([\d.]+);/u)?.[1],
    );
    assert.ok(OPACITY > 0 && OPACITY < 1, `Disabled opacity ${OPACITY}`);
    for (const BEHIND of ["pine"]) {
        const RATIO = contrast(
            faded("pine", BEHIND, OPACITY),
            faded("orchid", BEHIND, OPACITY),
        );
        assert.ok(
            RATIO >= MIN_DISABLED_CONTRAST,
            `Disabled primary on ${BEHIND} is ${RATIO}:1`,
        );
    }
});

/** Resolves a token mixed from two palette colors. */
function mixed(token) {
    const MIX = /--color-(\w+)\) ([\d.]+)%, var\(--color-(\w+)\)/u.exec(
        token.$root.$value,
    );
    assert.ok(MIX, token.$root.$value);
    return faded(MIX[1], MIX[3], Number(MIX[2]) / 100);
}

function assertContrastOn(text, fill, minimum) {
    const RATIO = contrast(channels(text), fill);
    assert.ok(RATIO >= minimum, `${text} is ${RATIO}:1`);
}

test("text reads on the background and on an item", () => {
    for (const FILL of [channels("pine"), mixed(TOKENS.surface)]) {
        assertContrastOn("frost", FILL, ENHANCED_CONTRAST);
        assertContrastOn("sage", FILL, ENHANCED_CONTRAST);
        assertContrastOn("orchid", FILL, MIN_TEXT_CONTRAST);
        assertContrastOn("rose", FILL, MIN_TEXT_CONTRAST);
        assertContrastOn("lichen", FILL, MIN_LINE_CONTRAST);
    }
});

test("text and edges read on a raised control", () => {
    const FILL = mixed(TOKENS.raised);
    assertContrastOn("frost", FILL, ENHANCED_CONTRAST);
    assertContrastOn("sage", FILL, MIN_TEXT_CONTRAST);
    assertContrastOn("lichen", FILL, MIN_LINE_CONTRAST);
    assertContrastOn("orchid", FILL, MIN_LINE_CONTRAST);
});

test("secondary action labels read at rest and on hover", () => {
    for (const FILL of ["sage", "frost"]) {
        assertContrast("pine", FILL, ENHANCED_CONTRAST);
    }
});
