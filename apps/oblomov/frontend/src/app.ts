/** Navigation, rendering, and shared dialogs. */
import type { Context } from "./context.ts";
import { h } from "./dom.ts";
import { parseRoute } from "./router.ts";
import { chainScreen, chainsScreen } from "./screens/chains.ts";
import { habitFormScreen } from "./screens/habit-form.ts";
import { habitScreen } from "./screens/habit.ts";
import { planScreen } from "./screens/plan.ts";
import { statsScreen } from "./screens/stats.ts";
import { todayScreen } from "./screens/today.ts";
import { celebrate, syncDevice } from "./services/device.ts";
import { createStore } from "./store.ts";

export interface AppSetup {
    root: Document;
    storage: Storage;
    day: string;
    newId: () => string;
}
const tabs = ["Today", "Chains", "Stats", "Plan"] as const;

function required(root: Document, selector: string): Element {
    const element = root.querySelector(selector);
    if (!element) {
        throw new Error(`Oblomov's page shell is missing ${selector}.`);
    }
    return element;
}

function confirm(root: Document, message: string, action: () => void): void {
    const dialog = h("dialog", { class: "dialog" }, h("p", {}, message));
    dialog.append(
        h(
            "button",
            {
                class: "btn btn-primary",
                onclick: () => {
                    dialog.close();
                    dialog.remove();
                    action();
                },
            },
            "Confirm",
        ),
        h(
            "button",
            {
                class: "btn btn-quiet",
                onclick: () => {
                    dialog.close();
                    dialog.remove();
                },
            },
            "Cancel",
        ),
    );
    root.body.append(dialog);
    dialog.showModal();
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
                        ctx.go(`/${id}`);
                    },
                },
                tab,
            );
            if (active === id) {
                link.setAttribute("aria-current", "page");
            }
            return link;
        }),
    );
}

function screen(
    ctx: Context,
    route: ReturnType<typeof parseRoute>,
): HTMLElement {
    const screens = {
        today: () => todayScreen(ctx),
        chains: () => chainsScreen(ctx),
        stats: () => statsScreen(ctx),
        plan: () => planScreen(ctx),
        habit: () => habitScreen(ctx, route.id ?? ""),
        edit: () => habitFormScreen(ctx, route.id),
        chain: () => chainScreen(ctx, route.id ?? "new"),
    };
    return screens[route.screen]();
}

export function mountApp(setup: AppSetup): void {
    const store = createStore(setup.storage);
    const header = required(setup.root, "#appHeader");
    const main = required(setup.root, "#mainContent");
    const mobile = required(setup.root, "#mobileNav");
    const ctx: Context = {
        store,
        day: setup.day,
        newId: setup.newId,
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
            location.hash = `#${path}`;
            render();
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
        confirm(message, action) {
            confirm(setup.root, message, action);
        },
    };
    function render(): void {
        const route = parseRoute(location.hash);
        if (route.screen !== "today") {
            ctx.groupCompletion.clear();
            ctx.peekGroups.clear();
        }
        const active = ["habit", "edit"].includes(route.screen)
            ? "today"
            : route.screen;
        const tab = active === "chain" ? "chains" : active;
        header.replaceChildren(
            h(
                "div",
                { class: "brand" },
                h("p", { class: "brand-name" }, "Oblomov"),
            ),
            nav(ctx, tab, "tabs tab-strip"),
        );
        mobile.replaceChildren(nav(ctx, tab, "mobile-tabs"));
        const focused = setup.root.activeElement?.getAttribute("data-key");
        main.replaceChildren(screen(ctx, route));
        if (focused) {
            setup.root
                .querySelector<HTMLElement>(
                    `[data-key="${CSS.escape(focused)}"]`,
                )
                ?.focus();
        }
    }
    store.subscribe(() => {
        render();
        syncDevice(store.current()).catch((error: unknown) =>
            ctx.announce(String(error)),
        );
    });
    globalThis.addEventListener("hashchange", render);
    render();
    syncDevice(store.current()).catch((error: unknown) =>
        ctx.announce(String(error)),
    );
}
