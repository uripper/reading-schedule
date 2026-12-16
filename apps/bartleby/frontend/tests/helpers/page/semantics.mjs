/** Structure that assistive technology relies on. Runs inside the page. */
import {
    describe,
    isVisible,
    visibleAll,
    visibleControls,
} from "./visible.mjs";

const REFERENCES = [
    "aria-activedescendant",
    "aria-controls",
    "aria-describedby",
    "aria-labelledby",
    "for",
];
const PARENTS = {
    gridcell: "[role='row'], tr",
    listitem: "ul, ol, [role='list']",
    option: "[role='listbox'], select, datalist",
    row: "[role='grid'], [role='rowgroup'], table",
    tab: "[role='tablist']",
};
/** Roles whose selected state assistive technology reports. */
const SELECTABLE = new Set([
    "columnheader",
    "gridcell",
    "option",
    "row",
    "tab",
]);

export function brokenReferences() {
    return REFERENCES.flatMap((attribute) =>
        [...document.querySelectorAll(`[${attribute}]`)].flatMap((element) =>
            element
                .getAttribute(attribute)
                .split(/\s+/u)
                .filter((id) => id !== "" && !document.getElementById(id))
                .map((id) => `${describe(element)} ${attribute}=${id}`),
        ),
    );
}

export function duplicateIds() {
    const IDS = Array.from(document.querySelectorAll("[id]"), ({ id }) => id);
    return IDS.filter((id, index) => IDS.indexOf(id) !== index);
}

export function orphanedRoles() {
    return Object.entries(PARENTS).flatMap(([role, parent]) =>
        visibleAll(`[role="${role}"]`)
            .filter((element) => !element.parentElement.closest(parent))
            .map(describe),
    );
}

export function unsupportedSelection() {
    return visibleAll("[aria-selected]")
        .filter((element) => !SELECTABLE.has(element.getAttribute("role")))
        .map(describe);
}

export function nestedControls() {
    const INTERACTIVE = "button, a[href], select, textarea, input";
    return visibleAll(`button, a[href], summary`)
        .filter((element) => element.querySelector(INTERACTIVE))
        .map(describe);
}

export function hiddenButFocusable() {
    return visibleControls()
        .filter((control) => control.closest("[aria-hidden='true']"))
        .map(describe);
}

/** Live regions that would read whole screens of controls aloud. */
export function chattyRegions() {
    return visibleAll("[aria-live]:not([aria-live='off']), [role='status']")
        .filter((region) =>
            [...region.querySelectorAll("button, input, select, a[href]")].some(
                isVisible,
            ),
        )
        .map((region) => `${region.localName}#${region.id}`);
}

export function headings() {
    return visibleAll("h1, h2, h3, h4, h5, h6").map((heading) => ({
        level: Number(heading.localName.at(1)),
        text: heading.textContent.trim(),
    }));
}

export function skippedHeadings() {
    return headings().flatMap(({ level, text }, index, all) =>
        index > 0 && level > all[index - 1].level + 1
            ? [`h${level} "${text}" follows h${all[index - 1].level}`]
            : [],
    );
}

export function imagesWithoutAlternatives() {
    return visibleAll("img:not([alt]), canvas:not([aria-hidden], [role])").map(
        describe,
    );
}

export function positiveTabStops() {
    return [...document.querySelectorAll("[tabindex]")]
        .filter((element) => element.tabIndex > 0)
        .map(describe);
}

/** A title every dialog is announced by, and a button that leaves it. */
export function incompleteDialogs() {
    return [...document.querySelectorAll("dialog:modal")].flatMap((dialog) => {
        const TITLE = document.getElementById(
            dialog.getAttribute("aria-labelledby"),
        );
        const IS_TITLED =
            TITLE?.matches("h1, h2, h3") && TITLE.textContent.trim();
        const CAN_LEAVE = [...dialog.querySelectorAll("button")].some(
            (button) =>
                isVisible(button) &&
                /^(?:cancel|close)$/iu.test(button.textContent.trim()),
        );
        return [
            ...(IS_TITLED
                ? []
                : [
                      `${dialog.id}${dialog.className} has no heading for a title`,
                  ]),
            ...(CAN_LEAVE
                ? []
                : [`${dialog.id}${dialog.className} has no Cancel or Close`]),
        ];
    });
}

/** Words on a control that its spoken name leaves out, so voice cannot use them. */
export function unspokenLabels() {
    const WORDS = (text) =>
        text
            .toLowerCase()
            .replace(/[^\p{L}\p{N}]+/gu, " ")
            .trim();
    return visibleAll("button[aria-label], a[aria-label], summary[aria-label]")
        .filter((control) => {
            const SEEN = [...control.querySelectorAll("*")]
                .filter(
                    (part) =>
                        part.childElementCount === 0 &&
                        !part.closest(".cover, .visually-hidden") &&
                        isVisible(part),
                )
                .map((part) => WORDS(part.textContent))
                .concat(
                    control.childElementCount === 0
                        ? WORDS(control.textContent)
                        : "",
                );
            const SPOKEN = WORDS(control.getAttribute("aria-label"));
            return !SEEN.every((text) => SPOKEN.includes(text));
        })
        .map(
            (control) =>
                `${describe(control)} is called "${control.getAttribute("aria-label")}"`,
        );
}
