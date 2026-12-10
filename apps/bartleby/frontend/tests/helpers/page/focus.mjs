/** Where keyboard focus is and how it shows. Runs inside the page. */
import { describe, isVisible, visibleControls } from "./visible.mjs";

const WATCHED = [
    "backgroundColor",
    "backgroundSize",
    "borderBottomColor",
    "boxShadow",
    "color",
    "outlineColor",
    "outlineStyle",
    "outlineWidth",
    "textDecorationLine",
];
const REACHABLE_FRAME =
    ".field-search, .combobox-field, .input-action-field, label";
const HIDDEN_BY_SYSTEM_COLORS = [
    "backgroundColor",
    "backgroundSize",
    "borderBottomColor",
    "boxShadow",
    "color",
];

/** Every visible cue of an element, its ::after, and the frame around it. */
function look(element, ignored) {
    const FRAME = element.closest(REACHABLE_FRAME);
    const STYLES = [
        getComputedStyle(element),
        getComputedStyle(element, "::after"),
        ...(FRAME ? [getComputedStyle(FRAME)] : []),
    ];
    return JSON.stringify(
        STYLES.map((style) =>
            WATCHED.filter((name) => !ignored.includes(name)).map((name) =>
                name.startsWith("outline") &&
                (style.outlineStyle === "none" ||
                    style.outlineColor === "rgba(0, 0, 0, 0)")
                    ? "none"
                    : style[name],
            ),
        ),
    );
}

/** The focused element and whether focusing it changed anything to look at. */
export function focused() {
    const ELEMENT = document.activeElement;
    if (!ELEMENT || ELEMENT === document.body) {
        return null;
    }
    const { bottom, left, right, top } = ELEMENT.getBoundingClientRect();
    return {
        box: { bottom, left, right, top },
        isOnScreen:
            isVisible(ELEMENT) &&
            bottom > 0 &&
            right > 0 &&
            top < innerHeight &&
            left < innerWidth,
        isCovered: isCovered(ELEMENT),
        key: focusKey(ELEMENT),
        name: describe(ELEMENT),
    };
}

/** Whether something else, such as a sticky bar, lies over the whole element. */
function isCovered(element) {
    const { bottom, left, right, top } = element.getBoundingClientRect();
    const POINTS = [0.1, 0.5, 0.9].flatMap((share) => [
        [left + (right - left) * 0.5, top + (bottom - top) * share],
        [left + (right - left) * share, top + (bottom - top) * 0.5],
    ]);
    return POINTS.every(([x, y]) => {
        const HIT = document.elementFromPoint(x, y);
        return !(
            HIT &&
            (element.contains(HIT) ||
                HIT.contains(element) ||
                element.closest(".book-card")?.contains(HIT))
        );
    });
}

let nextKey = 1;
const KEYS = new WeakMap();
function focusKey(element) {
    if (!KEYS.has(element)) {
        KEYS.set(element, nextKey);
        nextKey += 1;
    }
    return KEYS.get(element);
}

/** Controls that look the same whether or not the keyboard is on them. */
export function unmarkedFocus({ inSystemColors }) {
    const IGNORED = inSystemColors ? HIDDEN_BY_SYSTEM_COLORS : [];
    const MISSED = [];
    for (const CONTROL of visibleControls()) {
        if (CONTROL.tabIndex >= 0) {
            document.activeElement?.blur();
            const BEFORE = look(CONTROL, IGNORED);
            CONTROL.focus({ focusVisible: true, preventScroll: true });
            if (
                document.activeElement === CONTROL &&
                look(CONTROL, IGNORED) === BEFORE
            ) {
                MISSED.push(describe(CONTROL));
            }
        }
    }
    document.activeElement?.blur();
    return MISSED;
}

/** Keys of everything the keyboard should be able to reach. */
export function reachable() {
    return visibleControls()
        .filter((control) => control.tabIndex >= 0)
        .map((control) => ({
            key: focusKey(control),
            name: describe(control),
        }));
}

export function focusIsInside(selector) {
    return document.querySelector(selector).contains(document.activeElement);
}

export function isFocused(selector) {
    return document.querySelector(selector) === document.activeElement;
}

export function startOfPage() {
    document.activeElement?.blur();
    getSelection().removeAllRanges();
    scrollTo(0, 0);
}
