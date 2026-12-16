import { describe, expect, it } from "vite-plus/test";
import { click, habit, mount, must } from "./helpers/app.ts";

const goal = {
    id: "goal",
    text: "Better hygiene",
    behaviors: [
        {
            id: "first",
            text: "Turn on shower",
            impact: "high" as const,
            ease: "easy" as const,
        },
        { id: "second", text: "Turn on toothbrush", impact: null, ease: null },
    ],
};

function seedPlan(): void {
    mount("#/plan", {
        habits: [],
        log: {},
        chains: [],
        aspirations: [goal],
        doneSteps: {},
    });
}

describe("Plan", () => {
    it("adds a goal and behavior", () => {
        mount("#/plan");
        const goal =
            document.querySelector<HTMLInputElement>('input[name="goal"]');
        if (goal) {
            goal.value = "Sleep better";
        }
        document
            .querySelector<HTMLButtonElement>('button[aria-label="Add goal"]')
            ?.click();
        const behavior = document.querySelector<HTMLInputElement>(
            'input[name="behavior"]',
        );
        if (behavior) {
            behavior.value = "Go to bed early";
        }
        document
            .querySelector<HTMLButtonElement>(
                'button[aria-label="Add behavior"]',
            )
            ?.click();
        expect(
            JSON.parse(localStorage.getItem("oblomov") ?? "{}").aspirations[0]
                .behaviors[0].text,
        ).toBe("Go to bed early");
    });

    it("keeps each focus map inside its goal and puts unrated ideas apart", () => {
        seedPlan();
        const card = document.querySelector('[data-goal-id="goal"]');
        expect(
            card?.querySelector('[data-quadrant="0"]')?.textContent,
        ).toContain("Turn on shower");
        expect(
            card?.querySelector('[data-quadrant="unrated"]')?.textContent,
        ).toContain("Turn on toothbrush");
        expect(
            card?.querySelector('[data-quadrant="0"]')?.textContent,
        ).not.toContain("Turn on toothbrush");
        const entry = document.querySelector('main input[name="goal"]');
        expect(entry).toBeTruthy();
        expect(card).toBeTruthy();
        expect(
            Boolean(
                entry &&
                card &&
                entry.compareDocumentPosition(card) &
                    Node.DOCUMENT_POSITION_FOLLOWING,
            ),
        ).toBe(true);
    });
});

describe("Plan behavior rating", () => {
    it("rates a selected behavior and moves it into the right quadrant", () => {
        seedPlan();
        click("Turn on toothbrush");
        click("Big impact");
        click("Hard");
        expect(
            document.querySelector('[data-quadrant="1"]')?.textContent,
        ).toContain("Turn on toothbrush");
        expect(document.querySelector('[data-quadrant="unrated"]')).toBeNull();
    });

    it("prefills and links a habit made from a behavior", () => {
        seedPlan();
        click("Turn on toothbrush");
        click("Make habit");
        expect(
            document.querySelector<HTMLInputElement>('input[name="name"]')
                ?.value,
        ).toBe("Turn on toothbrush");
        const tiny = document.querySelector<HTMLInputElement>(
            'input[name="level-0"]',
        );
        if (tiny) {
            tiny.value = "Pick up toothbrush";
        }
        document.querySelector<HTMLFormElement>("main form")?.requestSubmit();
        const saved = JSON.parse(localStorage.getItem("oblomov") ?? "{}");
        expect(saved.aspirations[0].behaviors[1].habitId).toBe(
            saved.habits[0].id,
        );
    });
});

describe("Plan habit links", () => {
    it("files an existing habit under a goal", () => {
        mount("#/plan", {
            habits: [habit],
            log: {},
            chains: [],
            aspirations: [goal],
            doneSteps: {},
        });
        const select = must<HTMLSelectElement>(
            'select[aria-label="Add a habit to Better hygiene"]',
        );
        select.value = habit.id;
        select.dispatchEvent(new Event("change"));
        const saved = JSON.parse(localStorage.getItem("oblomov") ?? "{}");
        expect(
            saved.aspirations[0].behaviors.some(
                (idea: { habitId?: string }) => idea.habitId === habit.id,
            ),
        ).toBe(true);
    });

    it("asks before removing a behavior linked to a habit", () => {
        const linked = {
            ...goal,
            behaviors: [
                {
                    id: "first",
                    text: "Turn on shower",
                    impact: "high" as const,
                    ease: "easy" as const,
                    habitId: habit.id,
                },
            ],
        };
        mount("#/plan", {
            habits: [habit],
            log: {},
            chains: [],
            aspirations: [linked],
            doneSteps: {},
        });
        click("Turn on shower");
        click("Remove");
        expect(must<HTMLDialogElement>("dialog").textContent).toContain(
            "habit stays under No plan",
        );
        expect(
            JSON.parse(localStorage.getItem("oblomov") ?? "{}").aspirations[0]
                .behaviors,
        ).toHaveLength(1);
    });
});
