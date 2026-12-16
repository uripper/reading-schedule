/** Every host reaches the shared planner adapters through the same AppHost. */
import assert from "node:assert/strict";
import test from "node:test";
import { installPlannerApi } from "../dist/host/planner-api.js";

function fakeHost() {
    const CALLS = [];
    return {
        CALLS,
        host: {
            invoke: async (command, args) => {
                CALLS.push([command, args]);
                return {
                    activeWorkspaceId: "w1",
                    workspaces: [
                        {
                            archived: false,
                            bookCount: 0,
                            createdAt: "2026-01-01T00:00:00Z",
                            id: "w1",
                            name: "Fiction",
                            revision: 1,
                        },
                    ],
                };
            },
            nativeZoom: false,
            onSignInLink: async () => undefined,
            openUrl: async () => undefined,
            resolveCoverSrc: (src) => src ?? "",
        },
    };
}

test("renaming a workspace asks the host for workspace_rename", async () => {
    const { CALLS, host } = fakeHost();
    installPlannerApi(host);
    await globalThis.plannerApi.workspaces.rename("w1", "Fiction");
    assert.deepEqual(CALLS, [
        ["workspace_rename", { workspaceId: "w1", name: "Fiction" }],
    ]);
});

test("desktop-only actions exist only when the host provides them", async () => {
    const { CALLS, host } = fakeHost();
    installPlannerApi(host);
    assert.equal(globalThis.plannerApi.pickKoboDatabase, undefined);
    assert.equal(await globalThis.plannerApi.zoomIn(), 1);
    assert.deepEqual(CALLS, []);
});

test("native extras from the host are used as given", async () => {
    const { host } = fakeHost();
    installPlannerApi({
        ...host,
        native: {
            zoomIn: async () => 1.25,
            zoomOut: async () => 0.75,
            zoomReset: async () => 1,
        },
    });
    assert.equal(await globalThis.plannerApi.zoomIn(), 1.25);
});

test("cover sources are resolved by the host", () => {
    const { host } = fakeHost();
    installPlannerApi({ ...host, resolveCoverSrc: (src) => `host:${src}` });
    assert.equal(globalThis.plannerApi.resolveCoverSrc("a.png"), "host:a.png");
});
