import { describe, expect, it } from "vite-plus/test";
import { day, habit, mount, must } from "./helpers/app.ts";

describe("Today", () => {
    it("shows a due habit, its recipe, and today's progress", () => {
        mount("#/today", {
            habits: [habit],
            log: {},
            chains: [],
            aspirations: [],
            doneSteps: {},
        });
        expect(must<HTMLElement>("main").textContent).toContain("0/1 done");
        expect(must<HTMLProgressElement>("progress").value).toBe(0);
        expect(must<HTMLProgressElement>("progress").max).toBe(1);
        expect(must<HTMLElement>(".habit-card").textContent).not.toContain(
            "Skip",
        );
        expect(must<HTMLElement>("main").textContent).toContain(
            "After I brush my teeth, I will one tooth.",
        );
        must<HTMLButtonElement>('button[data-key="level-h1-0"]').click();
        expect(must<HTMLElement>("main").textContent).toContain("1/1 done");
        expect(must<HTMLProgressElement>("progress").value).toBe(1);
        expect(
            JSON.parse(localStorage.getItem("oblomov") ?? "{}").log.h1[day]
                .value,
        ).toBe(1);
    });

    it("shows habits due later under Not today", () => {
        const later = {
            ...habit,
            schedule: { type: "weekdays" as const, days: [5] },
        };
        mount("#/today", {
            habits: [later],
            log: {},
            chains: [],
            aspirations: [],
            doneSteps: {},
        });
        expect(must<HTMLElement>(".group-toggle").textContent).toContain(
            "Not today",
        );
    });

    it("shows progress within each goal and keeps a newly finished group open", () => {
        mount("#/today", {
            habits: [habit],
            log: {},
            chains: [],
            aspirations: [
                {
                    id: "goal",
                    text: "Better hygiene",
                    behaviors: [
                        {
                            id: "idea",
                            text: "Floss",
                            impact: "high",
                            ease: "easy",
                            habitId: "h1",
                        },
                    ],
                },
            ],
            doneSteps: {},
        });
        expect(
            must<HTMLButtonElement>(".habit-group button").textContent,
        ).toContain("0/1");
        must<HTMLButtonElement>('button[data-key="level-h1-0"]').click();
        expect(
            must<HTMLButtonElement>(".habit-group button").textContent,
        ).toContain("1/1");
        expect(
            must<HTMLButtonElement>('button[data-key="level-h1-0"]'),
        ).toBeTruthy();
    });

    it("uses a habit's own color only after it is done", () => {
        mount("#/today", {
            habits: [{ ...habit, color: "#8a3f6b" }],
            log: {},
            chains: [],
            aspirations: [],
            doneSteps: {},
        });
        expect(
            must<HTMLElement>(".habit-card").classList.contains("is-finished"),
        ).toBe(false);
        expect(
            must<HTMLElement>(".habit-card").style.getPropertyValue(
                "--habit-color",
            ),
        ).toBe("");
        must<HTMLButtonElement>('button[data-key="level-h1-0"]').click();
        expect(
            must<HTMLElement>(".habit-card").classList.contains("is-finished"),
        ).toBe(true);
        expect(
            must<HTMLElement>(".habit-card").style.getPropertyValue(
                "--habit-color",
            ),
        ).toBe("#8a3f6b");
    });

    it("shows compact amount controls with clear labels", () => {
        const count = {
            ...habit,
            kind: "count" as const,
            unit: "lessons",
            levels: [{ label: "Do a lesson", target: 1 }],
        };
        mount("#/today", {
            habits: [count],
            log: {},
            chains: [],
            aspirations: [],
            doneSteps: {},
        });
        const buttons = [
            ...must<HTMLElement>(".habit-control").querySelectorAll("button"),
        ];
        expect(buttons.map((button) => button.textContent)).toEqual([
            "−",
            "0 / 1",
            "+",
        ]);
        expect(
            must<HTMLElement>(".habit-control .amount-unit").textContent,
        ).toBe("lessons");
        expect(buttons[0]?.getAttribute("aria-label")).toBe(
            "Subtract one from Floss",
        );
        expect(buttons[2]?.getAttribute("aria-label")).toBe("Add one to Floss");
    });
});

describe("Today celebration", () => {
    it("celebrates once when a habit becomes done", () => {
        mount("#/today", {
            habits: [{ ...habit, celebration: "Nice work" }],
            log: {},
            chains: [],
            aspirations: [],
            doneSteps: {},
        });
        must<HTMLButtonElement>('button[data-key="level-h1-0"]').click();
        expect(must<HTMLElement>(".celebration-toast").textContent).toBe(
            "Nice work",
        );
        must<HTMLButtonElement>('button[data-key="level-h1-0"]').click();
        expect(document.querySelectorAll(".celebration-toast")).toHaveLength(1);
    });
});
