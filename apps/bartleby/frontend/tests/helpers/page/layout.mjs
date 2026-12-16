/** Measurements a designer would take. Runs inside the page. */
import {
    describe,
    isVisible,
    visibleAll,
    visibleControls,
    visibleText,
} from "./visible.mjs";

const TOLERANCE_PX = 1;
const FIELD_ROW_PX = 2;

/** A control is also pressed through its label and any overlay it stretches. */
function pressArea(control) {
    const BOX = control.getBoundingClientRect();
    const LABEL = control.matches("input[type='checkbox'], input[type='radio']")
        ? control.closest("label")?.getBoundingClientRect()
        : null;
    const AREA = LABEL ?? BOX;
    const OVERLAY = getComputedStyle(control, "::after");
    if (OVERLAY.content !== "none" && OVERLAY.position === "absolute") {
        return {
            height: Math.max(
                AREA.height,
                Number.parseFloat(OVERLAY.height) || 0,
            ),
            width: Math.max(AREA.width, Number.parseFloat(OVERLAY.width) || 0),
        };
    }
    return { height: AREA.height, width: AREA.width };
}

/** Links and fields inside a sentence take the sentence's line height. */
function isInline(control) {
    return control.matches(".field-inline, p a, label a");
}

/** Seven joined weekdays share one line, so joined options may be narrower. */
export function smallTargets(minimum, joinedMinimum = minimum) {
    return visibleControls()
        .filter((control) => !isInline(control) && control.role !== "img")
        .flatMap((control) => {
            const { height, width } = pressArea(control);
            const WIDTH_NEEDED = control.matches(".segmented-option")
                ? joinedMinimum
                : minimum;
            return height < minimum - TOLERANCE_PX / 2 ||
                width < WIDTH_NEEDED - TOLERANCE_PX / 2
                ? [
                      `${describe(control)} is ${width.toFixed(0)}x${height.toFixed(0)}`,
                  ]
                : [];
        });
}

/** Whatever scrolls sideways on purpose does not widen the page. */
function isInScroller(element) {
    for (
        let node = element.parentElement;
        node && node !== document.body;
        node = node.parentElement
    ) {
        if (
            ["auto", "scroll", "hidden", "clip"].includes(
                getComputedStyle(node).overflowX,
            )
        ) {
            return true;
        }
    }
    return false;
}

export function sidewaysOverflow() {
    const WIDTH = document.documentElement.clientWidth;
    const CULPRITS = visibleAll("*").filter((element) => {
        const { left, right } = element.getBoundingClientRect();
        return (
            (right > WIDTH + TOLERANCE_PX || left < -TOLERANCE_PX) &&
            !isInScroller(element)
        );
    });
    const PAGE = document.documentElement.scrollWidth;
    return [
        ...CULPRITS.map(describe),
        ...(PAGE > WIDTH + TOLERANCE_PX
            ? [`page is ${PAGE}px of ${WIDTH}px`]
            : []),
    ];
}

/** Text cut off with no ellipsis to say there is more. */
export function clippedText() {
    const CUTS = new Set(["clip", "hidden"]);
    return visibleText()
        .filter((element) => !element.closest(".cover"))
        .filter((element) => {
            const STYLE = getComputedStyle(element);
            if (
                STYLE.textOverflow === "ellipsis" ||
                STYLE.webkitLineClamp !== "none"
            ) {
                return false;
            }
            const RANGE = document.createRange();
            RANGE.selectNodeContents(element);
            const TEXT = RANGE.getBoundingClientRect();
            const BOX = element.getBoundingClientRect();
            return (
                (CUTS.has(STYLE.overflowX) &&
                    TEXT.right > BOX.right + TOLERANCE_PX) ||
                (CUTS.has(STYLE.overflowY) &&
                    TEXT.bottom > BOX.bottom + TOLERANCE_PX)
            );
        })
        .map(describe);
}

/** Controls whose middle another element lies over, so a press goes astray. */
export function coveredControls() {
    return visibleControls()
        .filter((control) => {
            control.scrollIntoView({ block: "center", inline: "center" });
            const { height, left, top, width } =
                control.getBoundingClientRect();
            const HIT = document.elementFromPoint(
                left + width / 2,
                top + height / 2,
            );
            return !(
                HIT &&
                (control.contains(HIT) ||
                    HIT.contains(control) ||
                    [...(control.labels ?? [])].some((label) =>
                        label.contains(HIT),
                    ))
            );
        })
        .map(describe);
}

export function smallText(minimum) {
    return visibleText()
        .filter((element) => !element.closest(".cover"))
        .flatMap((element) => {
            const SIZE = Number.parseFloat(getComputedStyle(element).fontSize);
            return SIZE < minimum ? [`${describe(element)} is ${SIZE}px`] : [];
        });
}

function shownText(element) {
    return element.textContent.trim().replace(/\s+/gu, " ");
}

/** Running text set in lines too long to follow back to the left. */
export function longLines(maximumCharacters) {
    return visibleAll("p")
        .filter((paragraph) => shownText(paragraph).length > maximumCharacters)
        .flatMap((paragraph) => {
            const RANGE = document.createRange();
            RANGE.selectNodeContents(paragraph);
            const LINES = new Set(
                Array.from(RANGE.getClientRects(), ({ top }) =>
                    Math.round(top),
                ),
            ).size;
            const LENGTH = shownText(paragraph).length / LINES;
            return LENGTH > maximumCharacters
                ? [
                      `${describe(paragraph)} runs ${LENGTH.toFixed(0)} characters`,
                  ]
                : [];
        });
}

export function tightParagraphs(minimumLeading) {
    return visibleAll("p:not(.book-name)")
        .filter((paragraph) => {
            const STYLE = getComputedStyle(paragraph);
            return (
                paragraph.getBoundingClientRect().height >
                    Number.parseFloat(STYLE.fontSize) * 3 &&
                paragraph.childElementCount === 0 &&
                Number.parseFloat(STYLE.lineHeight) /
                    Number.parseFloat(STYLE.fontSize) <
                    minimumLeading
            );
        })
        .map(describe);
}

/** More than one primary action leaves a reader to guess which matters. */
export function competingPrimaryActions() {
    const PRIMARY = visibleAll(".btn-primary").map(describe);
    return PRIMARY.length > 1 ? PRIMARY : [];
}

/** Things that still move although the reader asked for less motion. */
export function movement() {
    return document
        .getAnimations()
        .filter(
            (animation) =>
                animation.playState === "running" &&
                animation.effect.getComputedTiming().duration > 0,
        )
        .map((animation) => describe(animation.effect.target));
}

/** Buttons and fields side by side whose heights nearly, but do not, match. */
export function unevenRows() {
    const SELECTOR =
        ".dialog-actions, .books-secondary-controls, .page-heading-aside";
    return visibleAll(SELECTOR).flatMap((row) => {
        const PARTS = [
            ...row.querySelectorAll(".btn:not(.btn-quiet), select, input"),
        ].filter(isVisible);
        const HEIGHTS = PARTS.map(
            (part) => part.getBoundingClientRect().height,
        );
        const SPREAD = Math.max(...HEIGHTS) - Math.min(...HEIGHTS);
        return PARTS.length > 1 && SPREAD > FIELD_ROW_PX
            ? [`${describe(row)} heights ${HEIGHTS.join(", ")}`]
            : [];
    });
}

export function headingPosition() {
    const { left, top } = visibleAll("h1")[0].getBoundingClientRect();
    return { left: Math.round(left), top: Math.round(top) };
}

export function wrongCursors() {
    return visibleAll("button, summary, select, a[href]")
        .filter((control) => !control.disabled)
        .filter(
            (control) =>
                !["pointer", "text"].includes(getComputedStyle(control).cursor),
        )
        .map(describe);
}

export function typeSizes() {
    return [
        ...new Set(
            visibleText()
                .filter((element) => !element.closest(".cover"))
                .map((element) => getComputedStyle(element).fontSize),
        ),
    ];
}
