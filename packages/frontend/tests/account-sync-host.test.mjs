/** Account sync completes sign-in links through the host it was started with. */
import assert from "node:assert/strict";
import test from "node:test";
import { startAccountSync } from "../dist/account/account-sync.js";

function fakeDocument() {
    const NODES = new Map();
    return {
        getElementById: (id) => {
            if (!NODES.has(id)) {
                NODES.set(id, {
                    addEventListener: () => undefined,
                    hidden: true,
                    textContent: "",
                    value: "",
                });
            }
            return NODES.get(id);
        },
        visibilityState: "hidden",
    };
}

test("a sign-in link delivered to the host completes sign-in", async () => {
    const PREVIOUS_DOCUMENT = globalThis.document;
    const PREVIOUS_STORAGE = Object.getOwnPropertyDescriptor(
        globalThis,
        "sessionStorage",
    );
    const VALUES = new Map();
    globalThis.document = fakeDocument();
    Object.defineProperty(globalThis, "sessionStorage", {
        configurable: true,
        value: {
            getItem: (key) => VALUES.get(key) ?? null,
            setItem: (key, value) => VALUES.set(key, value),
        },
    });
    const CALLS = [];
    let deliver = () => undefined;
    const HOST = {
        invoke: async (command, args) => {
            CALLS.push([command, args]);
            if (command === "account_status") {
                return { configured: true, email: null };
            }
            return null;
        },
        nativeZoom: false,
        onSignInLink: async (listener) => {
            deliver = listener;
        },
        openUrl: async () => undefined,
        resolveCoverSrc: (src) => src ?? "",
    };
    const LINK = "bartleby://auth/callback?state=one&code=first";
    const REAL_SET_INTERVAL = globalThis.setInterval;
    globalThis.setInterval = () => 0;
    try {
        await startAccountSync(HOST, {
            applySyncedLibrary: async () => true,
            flushPendingChanges: async () => true,
        });
        deliver(LINK);
        await new Promise((resolve) => setTimeout(resolve, 20));
    } finally {
        globalThis.setInterval = REAL_SET_INTERVAL;
        globalThis.document = PREVIOUS_DOCUMENT;
        if (PREVIOUS_STORAGE !== undefined) {
            Object.defineProperty(
                globalThis,
                "sessionStorage",
                PREVIOUS_STORAGE,
            );
        }
    }
    assert.deepEqual(
        CALLS.find(([command]) => command === "account_complete_sign_in"),
        ["account_complete_sign_in", { url: LINK }],
    );
});
