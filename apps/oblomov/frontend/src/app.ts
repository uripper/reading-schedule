/** Navigation, rendering, and shared dialogs. */
import type { DateKey } from "@oblomov/domain/types";
import type { Context } from "./context.ts";
import { h } from "./dom.ts";
import { isRoute, parseRoute, type Route } from "./router.ts";
import { accountScreen } from "./screens/account.ts";
import { chainScreen, chainsScreen } from "./screens/chains.ts";
import { habitFormScreen } from "./screens/habit-form.ts";
import { habitScreen } from "./screens/habit.ts";
import { planScreen } from "./screens/plan.ts";
import { statsScreen } from "./screens/stats.ts";
import { todayScreen } from "./screens/today.ts";
import { type AccountService, unavailableAccount } from "./services/account.ts";
import { celebrate, syncDevice } from "./services/device.ts";
import { createStore, type Store } from "./store.ts";
import { ask } from "./ui/dialog.ts";
import { tickTimers } from "./ui/timer-control.ts";

export interface AppSetup {
    root: Document;
    storage: Storage;
    /** Today's day key, read again as time passes so the app moves on at midnight. */
    today: () => DateKey;
    newId: () => string;
    /** A ready account (tests), or a factory that builds one on the app's store. Neither: sync is unavailable. */
    account?: AccountService;
    accountFactory?: (store: Store, storage: Storage) => AccountService;
}
const tabs = ["Today", "Chains", "Stats", "Plan", "Account"] as const;
const icons = {
    Today: "today",
    Chains: "link",
    Stats: "stats",
    Plan: "flag",
    Account: "settings",
};
const glyph = (name: string) =>
    h("span", { class: "icon icon-" + name, "aria-hidden": "true" });
const APP_NAME = "Oblomov";
/** How often running timers redraw and the day is checked for midnight. */
const TICK_MS = 1000;

function required(root: Document, selector: string): Element {
    const element = root.querySelector(selector);
    if (!element) {
        throw new Error(`Oblomov's page shell is missing ${selector}.`);
    }
    return element;
}

function nav(ctx: Context, active: string, className: string): HTMLElement {
    return h(
        "div",
        { class: className },
        ...tabs.map((tab) => {
            const id = tab.toLowerCase();
            const link = h(
                "a",
                {
                    href: `#/${id}`,
                    class: active === id ? "tab-link is-active" : "tab-link",
                    onclick: (event: Event) => {
                        event.preventDefault();
                        document
                            .querySelector<HTMLElement>("#mobileNav")
                            ?.hidePopover?.();
                        ctx.go(`/${id}`);
                    },
                },
                glyph(icons[tab]),
                tab,
            );
            if (active === id) {
                link.setAttribute("aria-current", "page");
            }
            return link;
        }),
    );
}

function screen(ctx: Context, route: Route): HTMLElement {
    const screens = {
        today: () => todayScreen(ctx),
        chains: () => chainsScreen(ctx),
        stats: () => statsScreen(ctx),
        plan: () => planScreen(ctx),
        account: () => accountScreen(ctx),
        habit: () => habitScreen(ctx, { id: route.id ?? "", day: route.day }),
        edit: () => habitFormScreen(ctx, route.id),
        chain: () => chainScreen(ctx, route.id ?? "new"),
    };
    return screens[route.screen]();
}

function tabOf(route: Route): string {
    if (route.screen === "habit" || route.screen === "edit") {
        return "today";
    }
    return route.screen === "chain" ? "chains" : route.screen;
}

export function mountApp(setup: AppSetup): void {
    const store = createStore(setup.storage);
    const header = required(setup.root, "#appHeader");
    const main = required(setup.root, "#mainContent");
    const mobile = required(setup.root, "#mobileNav");
    let route = parseRoute(location.hash);
    let hasUnsavedChanges: () => boolean = () => false;
    function navigate(path: string): void {
        route = parseRoute(`#${path}`);
        location.hash = `#${path}`;
        render();
    }
    let shownDay = setup.today();
    const account =
        setup.account ??
        setup.accountFactory?.(store, setup.storage) ??
        unavailableAccount();
    const ctx: Context = {
        store,
        account,
        get day() {
            return shownDay;
        },
        newId: setup.newId,
        focusedHabit: null,
        tinyDay: null,
        selectedBehaviorId: null,
        groupCompletion: new Map(),
        peekGroups: new Set(),
        selectBehavior(id) {
            ctx.selectedBehaviorId = id;
            render();
        },
        refresh() {
            render();
        },
        go(path) {
            if (!hasUnsavedChanges()) {
                navigate(path);
                return;
            }
            ctx.confirm(
                "Leave without saving your changes?",
                () => navigate(path),
                "Leave",
            );
        },
        guardLeaving(hasChanges) {
            hasUnsavedChanges = hasChanges;
        },
        announce(message) {
            const status = setup.root.querySelector("#status");
            if (status) {
                status.textContent = message;
            }
        },
        celebrate(habit) {
            celebrate(habit.celebration || `${habit.name} done`).catch(
                (error: unknown) => ctx.announce(String(error)),
            );
        },
        confirm(message, action, actionLabel = "Confirm") {
            ask(message, [
                { label: actionLabel, action, className: "btn btn-primary" },
                {
                    label: "Cancel",
                    action: () => {},
                    className: "btn btn-quiet",
                },
            ]);
        },
    };
    function render(): void {
        if (route.screen !== "today") {
            ctx.groupCompletion.clear();
            ctx.peekGroups.clear();
        }
        const tab = tabOf(route);
        header.replaceChildren(
            h(
                "div",
                { class: "brand" },
                glyph("bed"),
                h("p", { class: "brand-name" }, APP_NAME),
            ),
            nav(ctx, tab, "tabs tab-strip"),
            h(
                "button",
                {
                    class: "btn btn-quiet menu-trigger",
                    type: "button",
                    popovertarget: "mobileNav",
                },
                tabs.find((name) => name.toLowerCase() === tab),
                glyph("menu"),
            ),
        );
        mobile.replaceChildren(nav(ctx, tab, "mobile-tabs"));
        const focused = setup.root.activeElement?.getAttribute("data-key");
        hasUnsavedChanges = () => false;
        main.replaceChildren(screen(ctx, route));
        const title = main.querySelector("h1")?.textContent;
        setup.root.title = title ? `${title} · ${APP_NAME}` : APP_NAME;
        const restored = focused
            ? setup.root.querySelector<HTMLElement>(
                  `[data-key="${CSS.escape(focused)}"]`,
              )
            : null;
        (restored ?? main.querySelector<HTMLElement>("[autofocus]"))?.focus();
    }
    /** Moves to the new day after midnight; otherwise keeps running timers counting. */
    function tick(): void {
        const now = setup.today();
        if (now !== shownDay) {
            shownDay = now;
            ctx.focusedHabit = null;
            render();
            return;
        }
        if (tickTimers(main)) {
            render();
        }
    }
    account.subscribe(render);
    store.subscribe(() => {
        render();
        syncDevice(store.current()).catch((error: unknown) =>
            ctx.announce(String(error)),
        );
    });
    globalThis.addEventListener("hashchange", () => {
        if (isRoute(location.hash)) {
            route = parseRoute(location.hash);
            render();
        }
    });
    setup.root.addEventListener("visibilitychange", tick);
    globalThis.addEventListener("focus", tick);
    setInterval(tick, TICK_MS);
    render();
    account.start();
    syncDevice(store.current()).catch((error: unknown) =>
        ctx.announce(String(error)),
    );
}
