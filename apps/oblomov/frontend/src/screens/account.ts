/** Account sign-in, sync state, and sign-out controls. */
import type { Context } from "../context.ts";
import { button, h, heading } from "../dom.ts";

function signedIn(ctx: Pick<Context, "account">): HTMLElement {
    const account = ctx.account.current();
    const screen = h(
        "div",
        { class: "account-actions" },
        h("p", {}, `Signed in as ${account.email}`),
    );
    if (account.syncing) {
        screen.append(h("p", {}, "Syncing…"));
    } else if (account.lastSync) {
        screen.append(
            h(
                "p",
                {},
                `Synced ${new Date(account.lastSync).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`,
            ),
        );
    }
    if (account.error) {
        screen.append(
            h("p", { role: "alert" }, `Sync failed: ${account.error}`),
        );
    }
    screen.append(
        button("Sync now", () => ctx.account.syncNow(), "btn btn-secondary"),
    );
    screen.append(button("Sign out", () => ctx.account.signOut()));
    return screen;
}

function signedOut(ctx: Pick<Context, "account">): HTMLElement {
    const account = ctx.account.current();
    const screen = h("div", { class: "account-actions" });
    screen.append(h("p", {}, "Sign in to sync your habits across devices."));
    if (account.error) {
        screen.append(h("p", { role: "alert" }, account.error));
    }
    screen.append(
        button(
            "Sign in with Google",
            () => ctx.account.signInWithGoogle(),
            "btn btn-primary",
        ),
    );
    const email = h("input", {
        type: "email",
        name: "email",
        placeholder: "you@example.com",
        autocomplete: "email",
        "aria-label": "Email address",
    });
    const error = h("p", { class: "field-error", role: "alert" });
    const send = button(
        "Email me a sign-in link",
        () => {
            const address = email.value.trim();
            if (!address) {
                email.setAttribute("aria-invalid", "true");
                error.textContent = "Enter your email address first.";
                email.focus();
                return;
            }
            return ctx.account.sendEmailLink(address);
        },
        "btn btn-secondary",
    );
    screen.append(h("label", {}, "Email address", email), error, send);
    return screen;
}

export function accountScreen(ctx: Pick<Context, "account">): HTMLElement {
    const account = ctx.account.current();
    const screen = h(
        "section",
        { class: "screen account-screen" },
        heading("Account"),
    );
    if (!account.available) {
        screen.append(
            h("p", {}, "Sync between devices isn't available in this version."),
        );
        return screen;
    }
    screen.append(account.email ? signedIn(ctx) : signedOut(ctx));
    if (account.message) {
        screen.append(h("p", { role: "status" }, account.message));
    }
    return screen;
}
