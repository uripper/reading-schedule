/** Connect the woven interface to the same device and account store. */
import { today } from "@oblomov/domain/dates";
import { readRoutine, saveRoutine, type Routine } from "./routine-store.ts";
import { accountScreen } from "./screens/account.ts";
import { createSupabaseAccount } from "./services/supabase-account.ts";
import { createStore } from "./store.ts";
import "@dedalus/design-system/styles/fonts.css";

const STORE = createStore(localStorage);
const ACCOUNT = createSupabaseAccount(STORE, localStorage);
let writing = false;

export const todayKey = today;
export const readModel = () => readRoutine(STORE.current());
export function saveModel(model: Routine): void {
    const state = STORE.current();
    const next = saveRoutine(state, model);
    if (JSON.stringify(next) === JSON.stringify(state)) {
        return;
    }
    writing = true;
    try {
        STORE.commit(() => next);
    } finally {
        writing = false;
    }
}

function accountPanel(): HTMLElement {
    const panel = accountScreen({ account: ACCOUNT });
    panel.id = "account";
    panel.querySelector(".page-heading")?.remove();
    const heading = document.createElement("h2");
    heading.textContent = "Account";
    const content = document.createElement("div");
    content.append(...panel.childNodes);
    panel.replaceChildren(heading, content);
    return panel;
}
export function connect(refresh: () => void) {
    STORE.subscribe(() => {
        if (!writing) {
            refresh();
        }
    });
    ACCOUNT.subscribe(() =>
        document.getElementById("account")?.replaceWith(accountPanel()),
    );
    ACCOUNT.start();
    return accountPanel;
}
