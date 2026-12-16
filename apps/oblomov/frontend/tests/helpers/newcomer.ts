/** Finding things the way a first-time user does: by the words on screen, not by internal names. */
import type { Habit } from "@oblomov/domain/types";
import { must } from "./app.ts";

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/** A label's own words, without the text of the control inside it. */
export const ownText = (label: Element): string =>
    [...label.childNodes]
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent)
        .join("")
        .trim();

/** The visible labels in `main`, in page order. */
export const labels = (): HTMLLabelElement[] =>
    [...document.querySelectorAll<HTMLLabelElement>("main label")].filter(
        (label) => !label.closest("[hidden]"),
    );

/** The control whose visible label starts with `text`. */
export function control<T extends Control = HTMLInputElement>(text: string): T {
    const label = labels().find((item) => ownText(item).startsWith(text));
    const found = label?.querySelector<T>("input, select, textarea");
    if (!found) {
        throw new Error(`No field labelled ${text}`);
    }
    return found;
}

/** Whether a visible field labelled `text` exists. */
export const hasField = (text: string): boolean =>
    labels().some((label) => ownText(label).startsWith(text));

export function typeInto(input: Control, value: string): void {
    input.value = value;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
}

/** The help text tied to a control with aria-describedby. */
export function hintFor(element: Element): string {
    const ids = element.getAttribute("aria-describedby")?.split(/\s+/u) ?? [];
    return ids
        .map((id) => document.getElementById(id)?.textContent ?? "")
        .join(" ")
        .trim();
}

export const submitForm = (): void => {
    must<HTMLFormElement>("main form").requestSubmit();
};

export function savedHabits(): Habit[] {
    const saved: unknown = JSON.parse(localStorage.getItem("oblomov") ?? "{}");
    if (!saved || typeof saved !== "object" || !("habits" in saved)) {
        return [];
    }
    return saved.habits as Habit[];
}

export const mainText = (): string => must("main").textContent;
