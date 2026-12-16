/** Text and edge contrast as WCAG defines it. Runs inside the page. */
import { describe, isVisible, visibleAll, visibleText } from "./visible.mjs";

const LARGE_TEXT_PX = 24;
const LARGE_BOLD_TEXT_PX = 18.66;
const BOLD_WEIGHT = 700;
const TEXT_RATIO = 4.5;
const LARGE_TEXT_RATIO = 3;
const EDGE_RATIO = 3;
const PEN = new OffscreenCanvas(1, 1).getContext("2d", {
    willReadFrequently: true,
});

/** Lets the browser resolve any color syntax, including color-mix. */
function parse(color) {
    PEN.clearRect(0, 0, 1, 1);
    PEN.fillStyle = color;
    PEN.fillRect(0, 0, 1, 1);
    const [RED, GREEN, BLUE, ALPHA] = PEN.getImageData(0, 0, 1, 1).data;
    return { alpha: ALPHA / 255, channels: [RED, GREEN, BLUE] };
}

function over(top, bottom, alpha = top.alpha) {
    return {
        alpha: 1,
        channels: top.channels.map(
            (value, index) =>
                value * alpha + bottom.channels[index] * (1 - alpha),
        ),
    };
}

function luminance({ channels }) {
    const [RED, GREEN, BLUE] = channels.map((value) => {
        const SHARE = value / 255;
        return SHARE <= 0.04045
            ? SHARE / 12.92
            : ((SHARE + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * RED + 0.7152 * GREEN + 0.0722 * BLUE;
}

function contrast(first, second) {
    const [LOW, HIGH] = [luminance(first), luminance(second)].toSorted(
        (left, right) => left - right,
    );
    return (HIGH + 0.05) / (LOW + 0.05);
}

function ancestry(element) {
    const CHAIN = [];
    for (let node = element; node; node = node.parentElement) {
        CHAIN.push(node);
        if (node.matches("dialog:modal")) {
            break;
        }
    }
    return CHAIN;
}

/** The color behind an element, through every translucent layer. */
export function backdrop(element) {
    let color = parse(
        getComputedStyle(document.documentElement).backgroundColor,
    );
    for (const NODE of ancestry(element).toReversed()) {
        color = over(parse(getComputedStyle(NODE).backgroundColor), color);
    }
    return color;
}

function fade(element) {
    return ancestry(element).reduce(
        (value, node) => value * Number(getComputedStyle(node).opacity),
        1,
    );
}

/** Pictures have no one color behind their text, and inactive text is exempt. */
function isExempt(element) {
    return Boolean(
        element.closest(
            ".cover, .today-artwork, .book-stage, :disabled, [aria-disabled='true']",
        ),
    );
}

function neededRatio(style) {
    const SIZE = Number.parseFloat(style.fontSize);
    const IS_LARGE =
        SIZE >= LARGE_TEXT_PX ||
        (SIZE >= LARGE_BOLD_TEXT_PX && Number(style.fontWeight) >= BOLD_WEIGHT);
    return IS_LARGE ? LARGE_TEXT_RATIO : TEXT_RATIO;
}

export function faintText() {
    return visibleText()
        .filter((element) => !isExempt(element))
        .flatMap((element) => {
            const STYLE = getComputedStyle(element);
            const BEHIND = backdrop(element);
            const INK = parse(STYLE.color);
            const RATIO = contrast(
                over(INK, BEHIND, INK.alpha * fade(element)),
                BEHIND,
            );
            return RATIO < neededRatio(STYLE)
                ? [`${describe(element)} is ${RATIO.toFixed(2)}:1`]
                : [];
        });
}

export function faintPlaceholders() {
    return visibleAll("input[placeholder], textarea[placeholder]").flatMap(
        (input) => {
            const INK = parse(getComputedStyle(input, "::placeholder").color);
            const BEHIND = backdrop(input);
            const RATIO = contrast(over(INK, BEHIND), BEHIND);
            return RATIO < TEXT_RATIO
                ? [`${describe(input)} is ${RATIO.toFixed(2)}:1`]
                : [];
        },
    );
}

function edges(element) {
    const STYLE = getComputedStyle(element);
    return ["Top", "Right", "Bottom", "Left"]
        .filter((side) => Number.parseFloat(STYLE[`border${side}Width`]) > 0)
        .map((side) => parse(STYLE[`border${side}Color`]));
}

/** Fields whose place on the page only an invisible edge would show. */
export function faintFields() {
    const FIELDS =
        "input:not([type='hidden'], .field-inline), select:not(.select-plain), textarea";
    return visibleAll(FIELDS)
        .filter((field) => !field.disabled)
        .flatMap((field) => {
            const FRAME =
                field.closest(
                    ".field-search, .combobox-field, .input-suffix-field, .stepper",
                ) ?? field;
            const OUTSIDE = backdrop(FRAME.parentElement);
            const PARTS = [...edges(FRAME), ...edges(field), backdrop(field)];
            const BEST = Math.max(
                ...PARTS.map((part) => contrast(over(part, OUTSIDE), OUTSIDE)),
            );
            return isVisible(field) && BEST < EDGE_RATIO
                ? [`${describe(field)} is ${BEST.toFixed(2)}:1`]
                : [];
        });
}

/** Icons and bars painted only with colors that high contrast takes away. */
export function vanishedPaint() {
    const PAINTED = [
        ...visibleAll(".icon").map((icon) => ({
            behind: icon.parentElement,
            ink: getComputedStyle(icon).backgroundColor,
            part: icon,
        })),
        ...visibleAll(".switch").map((toggle) => ({
            behind: toggle,
            ink: getComputedStyle(toggle, "::after").backgroundColor,
            part: toggle,
        })),
        ...visibleAll("progress").map((bar) => ({
            behind: bar.parentElement,
            ink: getComputedStyle(bar).borderTopColor,
            part: bar,
        })),
    ];
    return PAINTED.filter(({ behind, ink }) => {
        const BEHIND = backdrop(behind);
        return contrast(over(parse(ink), BEHIND), BEHIND) < EDGE_RATIO;
    }).map(({ part }) => describe(part));
}

/** Choices that look just like the ones not chosen. */
export function unmarkedChoices() {
    const PAIRS = [
        ["[role='tab'][aria-selected='true']", "::after"],
        [".mobile-tab[aria-current='page']", "::before"],
        ["[aria-pressed='true'].segmented-option", null],
        [".day.is-selected", null],
    ];
    return PAIRS.flatMap(([selector, part]) =>
        visibleAll(selector).flatMap((element) => {
            const BEHIND = backdrop(element.parentElement);
            const INK = parse(getComputedStyle(element, part).backgroundColor);
            return contrast(over(INK, BEHIND), BEHIND) < EDGE_RATIO
                ? [describe(element)]
                : [];
        }),
    );
}
