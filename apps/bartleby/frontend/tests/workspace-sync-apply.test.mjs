/** Changes from another device appear without restarting the screen. */
import assert from "node:assert/strict";
import test from "node:test";
import { SOURCE_ID, catalog, switchDeps } from "./helpers/workspaces.mjs";

const { applySyncedLibrary, bindSyncedLibrary } =
    await import("../dist/renderer/workspaces/workspace-sync-apply.js");
const { finishApplyingWorkspace, setLoadedWorkspace } =
    await import("../dist/renderer/workspaces/workspace-store.js");

/** Shows the source workspace, optionally behind an open dialog. */
function showSource(t, overrides = {}) {
    const PREVIOUS = globalThis.document;
    const SCREEN = { dialog: overrides.dialog ?? null };
    globalThis.document = {
        getElementById: () => {
            throw new Error(
                "Applying a sync must not show the loading screen.",
            );
        },
        querySelector: () => SCREEN.dialog,
    };
    t.after(() => {
        globalThis.document = PREVIOUS;
    });
    setLoadedWorkspace({
        catalog: catalog(SOURCE_ID),
        needsReplan: false,
        revision: 1,
        workspaceId: SOURCE_ID,
    });
    finishApplyingWorkspace(SOURCE_ID);
    const FAKES = switchDeps(overrides);
    FAKES.DEPS.api.list = () => Promise.resolve(catalog(SOURCE_ID));
    bindSyncedLibrary({ deps: FAKES.DEPS });
    const save = () => {
        FAKES.CALLS.push(`save:ready=${FAKES.STATE.ready}`);
        return Promise.resolve();
    };
    return { ...FAKES, SCREEN, save };
}

test("local edits are saved before synced changes replace the screen", async (t) => {
    const { CALLS, STATE, save } = showSource(t);
    assert.equal(await applySyncedLibrary(save), true);
    const ORDER = ["flush", "save:ready=false", `load:${SOURCE_ID}`];
    assert.deepEqual(
        CALLS.filter((call) => ORDER.includes(call)),
        ORDER,
    );
    assert.equal(STATE.ready, true);
});

test("synced changes keep the reader's place and unsaved drafts", async (t) => {
    const { CALLS, save } = showSource(t);
    await applySyncedLibrary(save);
    assert.equal(CALLS.includes("reset"), false);
});

test("synced changes wait for an open dialog to close", async (t) => {
    const DIALOG = new EventTarget();
    const { CALLS, SCREEN, save } = showSource(t, { dialog: DIALOG });
    const APPLYING = applySyncedLibrary(save);
    await Promise.resolve();
    assert.deepEqual(CALLS, []);
    SCREEN.dialog = null;
    DIALOG.dispatchEvent(new Event("close"));
    assert.equal(await APPLYING, true);
});

test("synced changes are held when local edits cannot be saved", async (t) => {
    const { CALLS, STATE, save } = showSource(t, { flushResult: false });
    assert.equal(await applySyncedLibrary(save), false);
    assert.deepEqual(CALLS, ["flush"]);
    assert.equal(STATE.ready, true);
});

test("the screen stays usable when synced changes cannot be saved", async (t) => {
    const { STATE } = showSource(t);
    await assert.rejects(applySyncedLibrary(() => Promise.reject("disk full")));
    assert.equal(STATE.ready, true);
});
