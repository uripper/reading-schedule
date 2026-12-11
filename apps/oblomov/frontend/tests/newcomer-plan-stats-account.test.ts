/**
 * Persona: a newcomer on the Plan, Stats, and Account tabs. Buttons use words, numbers say what they count,
 * and nothing mentions how the app was built.
 */
import { describe, expect, it, vi } from "vite-plus/test";
import { mountApp } from "../src/app.ts";
import type { AccountService } from "../src/services/account.ts";
import { click, day, empty, habit, mount, must } from "./helpers/app.ts";
import { hintFor, mainText } from "./helpers/newcomer.ts";

const goal = {
    id: "g",
    text: "Sleep better",
    behaviors: [
        {
            id: "b",
            text: "No phone in bed",
            impact: null,
            ease: null,
        },
    ],
};

describe("Newcomer: Plan", () => {
    it("labels the add buttons with words, not +", () => {
        mount("#/plan", { ...empty, aspirations: [goal] });
        for (const add of document.querySelectorAll("main .plan-add-button")) {
            expect(add.textContent).not.toBe("+");
        }
    });

    it("gives an example behavior", () => {
        mount("#/plan", { ...empty, aspirations: [goal] });
        expect(
            must<HTMLInputElement>('input[name="behavior"]').placeholder,
        ).toMatch(/e\.g\.|for example/iu);
    });

    it("names the action on the delete-goal confirm button", () => {
        mount("#/plan", { ...empty, aspirations: [goal] });
        click("Delete goal");
        const labels = [...must("dialog").querySelectorAll("button")].map(
            (b) => b.textContent,
        );
        expect(labels).toContain("Delete");
    });

    it("explains what impact and ease mean when rating", () => {
        mount("#/plan", { ...empty, aspirations: [goal] });
        click("No phone in bed");
        expect(must(".plan-selection").textContent).toMatch(
            /how much|how easy/iu,
        );
    });
});

describe("Newcomer: Stats", () => {
    const withHabit = { ...empty, habits: [habit] };

    it("gives the best streak a unit", () => {
        mount("#/stats", withHabit);
        const tile = [...document.querySelectorAll("main .stat-tile")].find(
            (item) => item.textContent.includes("Best streak"),
        );
        expect(tile?.textContent ?? "").toMatch(/days?/u);
    });

    it("says what the percentage counts", () => {
        mount("#/stats", withHabit);
        expect(must(".stat-grid").textContent).toMatch(/done/iu);
    });

    it("gives each habit row's streak a unit", () => {
        mount("#/stats", withHabit);
        const row = [...document.querySelectorAll("main .list-row")].find(
            (item) => item.textContent.startsWith("Floss"),
        );
        expect(row?.textContent ?? "").toMatch(/days?/u);
    });

    it("labels the restore button with visible words", () => {
        mount("#/stats", withHabit);
        const file = must<HTMLInputElement>('main input[type="file"]');
        expect(file.closest("label")?.textContent ?? "").toMatch(/restore/iu);
    });

    it("says restoring replaces everything before a file is picked", () => {
        mount("#/stats", withHabit);
        const file = must<HTMLInputElement>('main input[type="file"]');
        expect(hintFor(file)).toMatch(/replace/iu);
    });

    it("explains what a backup is for", () => {
        mount("#/stats", withHabit);
        const backUp = [...document.querySelectorAll("main button")].find(
            (b) => b.textContent === "Back up",
        );
        expect(backUp ? hintFor(backUp) : "").toMatch(/file|another device/iu);
    });

    it("writes the chart key in words, without symbols", () => {
        mount("#/stats", withHabit);
        expect(must(".chart-key").textContent).not.toMatch(/[■□]/u);
    });
});

describe("Newcomer: Account", () => {
    it("doesn't mention builds", () => {
        mount("#/account");
        expect(mainText()).not.toMatch(/\bbuild\b/iu);
    });

    it("asks for an email address before sending a link", () => {
        const sendEmailLink = vi.fn(() => Promise.resolve());
        mount("#/account");
        mountApp({
            root: document,
            storage: localStorage,
            today: () => day,
            newId: () => "id",
            account: signedOutAccount(sendEmailLink),
        });
        click("Email me a sign-in link");
        expect(sendEmailLink).not.toHaveBeenCalled();
        expect(mainText()).toMatch(/enter your email/iu);
    });
});

function signedOutAccount(
    sendEmailLink: AccountService["sendEmailLink"],
): AccountService {
    return {
        current: () => ({
            available: true,
            email: null,
            syncing: false,
            lastSync: null,
            error: null,
            message: null,
        }),
        subscribe: () => undefined,
        start: () => undefined,
        signInWithGoogle: () => Promise.resolve(),
        sendEmailLink,
        syncNow: () => Promise.resolve(),
        signOut: () => Promise.resolve(),
    };
}
