import { describe, expect, it, vi } from "vite-plus/test";
import { mountApp } from "../src/app.ts";
import type { AccountService, AccountStatus } from "../src/services/account.ts";
import { click, mount, must } from "./helpers/app.ts";

describe("Account", () => {
    it("shows the account tab even without sync settings", () => {
        mount("#/account");
        expect(must<HTMLElement>("main h1").textContent).toBe("Account");
        expect(must<HTMLElement>("main").textContent).toContain(
            "Sync between devices isn't available",
        );
        expect(
            must<HTMLAnchorElement>('#mobileNav a[href="#/account"]'),
        ).toBeTruthy();
    });
});

describe("Account actions", () => {
    it("lets a signed-out user request an email link", () => {
        const sendEmailLink = vi.fn(() => Promise.resolve());
        const account = fakeAccount({ email: null }, { sendEmailLink });
        mountAccount(account);
        must<HTMLInputElement>('input[name="email"]').value = "me@example.com";
        click("Email me a sign-in link");
        expect(sendEmailLink).toHaveBeenCalledWith("me@example.com");
    });

    it("shows sync and sign-out actions for a signed-in user", () => {
        const syncNow = vi.fn(() => Promise.resolve());
        const signOut = vi.fn(() => Promise.resolve());
        const account = fakeAccount(
            { email: "me@example.com" },
            { syncNow, signOut },
        );
        mountAccount(account);
        expect(must("main").textContent).toContain(
            "Signed in as me@example.com",
        );
        click("Sync now");
        click("Sign out");
        expect(syncNow).toHaveBeenCalledOnce();
        expect(signOut).toHaveBeenCalledOnce();
    });
});

function fakeAccount(
    status: Partial<AccountStatus>,
    actions: Partial<AccountService>,
): AccountService {
    return {
        current: () => ({
            available: true,
            email: null,
            syncing: false,
            lastSync: null,
            error: null,
            message: null,
            ...status,
        }),
        subscribe: () => undefined,
        start: () => undefined,
        signInWithGoogle: () => Promise.resolve(),
        sendEmailLink: () => Promise.resolve(),
        syncNow: () => Promise.resolve(),
        signOut: () => Promise.resolve(),
        ...actions,
    };
}

function mountAccount(account: AccountService): void {
    mount("#/account");
    mountApp({
        root: document,
        storage: localStorage,
        today: () => "2026-12-10",
        newId: () => "id",
        account,
    });
}
