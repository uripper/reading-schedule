/** Small DOM builders for the framework-free screens. */
export type Child = Node | string | number | null | undefined | false;
const special: Record<string, (node: HTMLElement, value: string) => void> = {
    class: (node, value) => {
        node.className = value;
    },
    text: (node, value) => {
        node.textContent = value;
    },
    checked: (node, value) => {
        if (node instanceof HTMLInputElement) {
            node.checked = value === "true";
        }
    },
    value: (node, value) => {
        if (
            node instanceof HTMLInputElement ||
            node instanceof HTMLSelectElement ||
            node instanceof HTMLOptionElement
        ) {
            node.value = value;
        } else if (node instanceof HTMLProgressElement) {
            node.value = Number(value);
        }
    },
};
function attribute(node: HTMLElement, key: string, value: unknown): void {
    if (value == null || value === false) {
        return;
    }
    if (key.startsWith("on") && typeof value === "function") {
        node.addEventListener(
            key.slice(2).toLowerCase(),
            value as EventListener,
        );
        return;
    }
    if (
        typeof value !== "string" &&
        typeof value !== "number" &&
        value !== true
    ) {
        return;
    }
    const text = String(value);
    const handler = special[key];
    if (handler) {
        handler(node, text);
    } else {
        node.setAttribute(key, text);
    }
}
export function h<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    props: Record<string, unknown> = {},
    ...children: Child[]
): HTMLElementTagNameMap[K] {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
        attribute(node, key, value);
    }
    for (const child of children) {
        if (child !== null && child !== undefined && child !== false) {
            node.append(child instanceof Node ? child : String(child));
        }
    }
    return node;
}

export const icon = (name: string): HTMLElement =>
    h("span", { class: `icon icon-${name}`, "aria-hidden": "true" });
export const button = (
    label: string,
    click: () => void | Promise<void>,
    className = "btn",
): HTMLButtonElement =>
    h("button", { class: className, type: "button", onclick: click }, label);
export const heading = (title: string): HTMLElement =>
    h("div", { class: "page-heading" }, h("h1", {}, title));
export const field = (
    label: string,
    name: string,
    value: string,
): HTMLLabelElement => typedField(label, name, { value, type: "text" });
export const typedField = (
    label: string,
    name: string,
    input: { value: string; type: string },
): HTMLLabelElement =>
    h(
        "label",
        {},
        label,
        h("input", {
            name,
            type: input.type,
            value: input.value,
            "data-key": name,
        }),
    );
