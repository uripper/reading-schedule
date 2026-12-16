import assert from "node:assert/strict";
import test from "node:test";

import { activateTab } from "../dist/renderer/tabs.js";
import { installFakeDom } from "./helpers/fake-dom.mjs";

function tabButton(dom, name, isMobile) {
    const BUTTON = dom.createElement("button");
    BUTTON.className = isMobile ? "tab mobile-tab" : "tab";
    BUTTON.dataset.tab = name;
    if (!isMobile) {
        BUTTON.setAttribute("role", "tab");
    }
    BUTTON.textContent = name;
    return BUTTON;
}

function navigationFixture(dom) {
    const DESKTOP = [
        tabButton(dom, "today", false),
        tabButton(dom, "books", false),
    ];
    const MOBILE = [
        tabButton(dom, "today", true),
        tabButton(dom, "books", true),
    ];
    const PANELS = [
        dom.createElement("section", "tab-today"),
        dom.createElement("section", "tab-books"),
    ];
    dom.document.querySelectorAll = (selector) => {
        if (selector === ".tab[data-tab]") {
            return [...DESKTOP, ...MOBILE];
        }
        if (selector === ".panel") {
            return PANELS;
        }
        return [];
    };
    return { desktop: DESKTOP, mobile: MOBILE };
}

test("phone navigation announces the active destination after switching", () => {
    const DOM = installFakeDom();
    try {
        const { desktop: DESKTOP, mobile: MOBILE } = navigationFixture(DOM);
        activateTab("books");
        assert.equal(MOBILE[1].getAttribute("aria-current"), "page");
        assert.equal(MOBILE[0].getAttribute("aria-current"), null);
        assert.equal(DESKTOP[1].getAttribute("aria-selected"), "true");

        activateTab("today");
        assert.equal(MOBILE[0].getAttribute("aria-current"), "page");
        assert.equal(MOBILE[1].getAttribute("aria-current"), null);
    } finally {
        DOM.restore();
    }
});
