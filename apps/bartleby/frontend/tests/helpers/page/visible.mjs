/** What a reader can currently see and use. Runs inside the page. */
const CONTROLS =
    "button, a[href], input:not([type='hidden']), select, textarea, summary, [tabindex='0']";

/** The open dialog or month if there is one, because it covers everything else. */
export function activeRoot() {
    return (
        [...document.querySelectorAll("dialog:modal")].at(-1) ??
        document.querySelector(
            "body:has(#calendarDayBtn[aria-expanded='true']) #calendar",
        ) ??
        document.body
    );
}

export function isVisible(element) {
    if (
        !element.checkVisibility({
            opacityProperty: true,
            visibilityProperty: true,
        }) ||
        element.closest(".visually-hidden, .skip-link:not(:focus)")
    ) {
        return false;
    }
    const BOX = element.getBoundingClientRect();
    return BOX.width > 1 && BOX.height > 1;
}

export function visibleAll(selector) {
    return [...activeRoot().querySelectorAll(selector)].filter(isVisible);
}

export function visibleControls() {
    return visibleAll(CONTROLS).filter((control) => !control.disabled);
}

/** Elements that hold text of their own, rather than only other elements. */
export function visibleText() {
    return visibleAll("*").filter((element) =>
        [...element.childNodes].some(
            (node) => node.nodeType === Node.TEXT_NODE && /\S/u.test(node.data),
        ),
    );
}

/** A short description that lets a person find the element. */
export function describe(element) {
    const ID = element.id && `#${element.id}`;
    const CLASSES = [...element.classList].map((name) => `.${name}`).join("");
    const TEXT = element.textContent.trim().replace(/\s+/gu, " ").slice(0, 40);
    return `${element.localName}${ID}${CLASSES} "${TEXT}"`;
}
