/** Book dialog Workspace field: resetting the form must not pick another workspace. */
import assert from "node:assert/strict";
import test from "node:test";

import { fillWorkspaceOptions } from "../dist/renderer/workspaces/workspace-selector.js";
import { installFakeDom } from "./helpers/fake-dom.mjs";
import {
    resetSelectLikeForm,
    withSelectSemantics,
} from "./helpers/fake-select.mjs";

function workspace(id) {
    return {
        archived: false,
        bookCount: 1,
        createdAt: "2026-01-01T00:00:00Z",
        id,
        name: id.toUpperCase(),
        revision: 1,
    };
}

const WORKSPACES = [workspace("a"), workspace("b"), workspace("c")];

test("a form reset keeps the workspace on screen, not the first one", () => {
    const DOM = installFakeDom();
    try {
        const SELECT = withSelectSemantics(DOM.createElement("select"));
        fillWorkspaceOptions(SELECT, WORKSPACES, "b");
        assert.equal(SELECT.value, "b");
        resetSelectLikeForm(SELECT);
        assert.equal(SELECT.value, "b");
    } finally {
        DOM.restore();
    }
});

test("a form reset undoes a workspace picked for the previous book", () => {
    const DOM = installFakeDom();
    try {
        const SELECT = withSelectSemantics(DOM.createElement("select"));
        fillWorkspaceOptions(SELECT, WORKSPACES, "b");
        SELECT.value = "c";
        resetSelectLikeForm(SELECT);
        assert.equal(SELECT.value, "b");
    } finally {
        DOM.restore();
    }
});

test("only the selected workspace is the default option", () => {
    const DOM = installFakeDom();
    try {
        const SELECT = withSelectSemantics(DOM.createElement("select"));
        fillWorkspaceOptions(SELECT, WORKSPACES, "c");
        assert.deepEqual(
            SELECT.children.map((option) => option.defaultSelected),
            [false, false, true],
        );
    } finally {
        DOM.restore();
    }
});
