import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vite-plus/test";
import { mountToday } from "../src/today.ts";

const TODAY = "2026-12-10";
const PAGE = readFileSync(
    path.join(import.meta.dirname, "..", "index.html"),
    "utf8",
);

function freshPage(): void {
    const BODY = /<body>([\s\S]*)<\/body>/u.exec(PAGE)?.[1] ?? "";
    document.body.innerHTML = BODY;
}

let nextId = 0;
const mount = () =>
    mountToday({
        root: document,
        storage: localStorage,
        today: TODAY,
        newId: () => `h${(nextId += 1)}`,
    });

function field(name: string): HTMLInputElement {
    const INPUT = document.querySelector<HTMLInputElement>(
        `#addHabit [name="${name}"]`,
    );
    if (!INPUT) {
        throw new Error(`No ${name} field`);
    }
    return INPUT;
}

function addHabit(name: string, tinyVersion: string, anchor: string): void {
    field("name").value = name;
    field("tinyVersion").value = tinyVersion;
    field("anchor").value = anchor;
    document.querySelector<HTMLFormElement>("#addHabit")?.requestSubmit();
}

const rows = () => [...document.querySelectorAll("#habitList > li")];
const checkbox = (row: Element) =>
    row.querySelector<HTMLInputElement>('input[type="checkbox"]');

describe("Today", () => {
    beforeEach(() => {
        localStorage.clear();
        nextId = 0;
        freshPage();
    });

    it("says there are no habits yet", () => {
        mount();
        expect(rows()).toHaveLength(0);
        expect(
            document.querySelector("#emptyToday")?.hasAttribute("hidden"),
        ).toBe(false);
    });

    it("adds a habit and shows its recipe", () => {
        mount();
        addHabit("Floss", "floss one tooth", "brush my teeth");
        expect(rows()).toHaveLength(1);
        expect(rows()[0]?.textContent).toContain("Floss");
        expect(rows()[0]?.textContent).toContain(
            "After I brush my teeth, I will floss one tooth.",
        );
        expect(
            document.querySelector("#emptyToday")?.hasAttribute("hidden"),
        ).toBe(true);
        expect(field("name").value).toBe("");
    });

    it("shows just the tiny version when there's no anchor", () => {
        mount();
        addHabit("Floss", "floss one tooth", "");
        expect(rows()[0]?.textContent).toContain("Floss one tooth.");
        expect(rows()[0]?.textContent).not.toContain("After I");
    });

    it("names each checkbox after its habit", () => {
        mount();
        addHabit("Floss", "", "");
        const BOX = checkbox(rows()[0] as Element);
        const LABEL = document.querySelector(`label[for="${BOX?.id}"]`);
        expect(LABEL?.textContent).toBe("Floss");
    });

    it("keeps habits and today's ticks after a reload", () => {
        mount();
        addHabit("Floss", "", "");
        checkbox(rows()[0] as Element)?.click();
        freshPage();
        mount();
        expect(rows()).toHaveLength(1);
        expect(checkbox(rows()[0] as Element)?.checked).toBe(true);
    });

    it("unticking clears the day", () => {
        mount();
        addHabit("Floss", "", "");
        checkbox(rows()[0] as Element)?.click();
        checkbox(rows()[0] as Element)?.click();
        freshPage();
        mount();
        expect(checkbox(rows()[0] as Element)?.checked).toBe(false);
    });
});
