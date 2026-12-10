/** WCAG 2.2 contrast math for palette tests: colors are sRGB channels from 0 to 1. */

const MAX_CHANNEL = 255;
const CHANNEL_WEIGHTS = [0.2126, 0.7152, 0.0722];
const LUMINANCE_OFFSET = 0.05;
const LINEAR_LIMIT = 0.04045;
const HEX_PATTERN = /^#([0-9a-f]{6})$/iu;

/** `#rrggbb` as three channels. */
export function hexChannels(hex) {
    const DIGITS = HEX_PATTERN.exec(hex)?.[1];
    if (DIGITS === undefined) {
        throw new Error(`Not a #rrggbb hex color: ${hex}`);
    }
    return Array.from(Buffer.from(DIGITS, "hex"), (byte) => byte / MAX_CHANNEL);
}

/** `color-mix(in srgb, first share, second)`, with `share` from 0 to 1. */
export function mixChannels(first, second, share) {
    return first.map(
        (channel, index) => channel * share + second[index] * (1 - share),
    );
}

function linearize(channel) {
    if (channel <= LINEAR_LIMIT) {
        return channel / 12.92;
    }
    return ((channel + 0.055) / 1.055) ** 2.4;
}

function luminance(color) {
    return color.reduce(
        (sum, channel, index) =>
            sum + CHANNEL_WEIGHTS[index] * linearize(channel),
        0,
    );
}

/** The WCAG contrast ratio of two colors, from 1 to 21. */
export function contrastRatio(first, second) {
    const [DARK, LIGHT] = [luminance(first), luminance(second)].toSorted(
        (left, right) => left - right,
    );
    return (LIGHT + LUMINANCE_OFFSET) / (DARK + LUMINANCE_OFFSET);
}
