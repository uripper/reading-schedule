import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { bindDialogFocus } from "../dist/renderer/accessibility/a11y-dialog-focus.js";
import { formatHeaderSessionsText } from "../dist/renderer/app/today/today_header.js";
import { bindSettingsSectionTabs } from "../dist/renderer/settings/section_tabs.js";
import { statusBreakdown } from "../dist/renderer/stats/helpers.js";
import { monthBars } from "../dist/renderer/stats/month-bars.js";
import { finishCountLabel } from "../dist/renderer/stats/timeline.js";
import { installFakeDom } from "./helpers/fake-dom.mjs";

const HTML = readFileSync(new URL("../index.html", import.meta.url), "utf8");

function withDom(run) {
    const DOM = installFakeDom();
    try {
        run(DOM);
    } finally {
        DOM.restore();
    }
}

test("goal reader: metric text gives numbers beyond color", () => {
    assert.equal(formatHeaderSessionsText(2, 4), "2 / 4 sessions");
    assert.match(HTML, /id="todayGoalText"/u);
    assert.match(HTML, /id="headerSessionsStatus"[^>]*>0 \/ 0 sessions/u);
});

test("stats reader: status breakdown includes every reading state", () => {
    const COUNTS = statusBreakdown([
        { status: "to_read" },
        { status: "in_progress" },
        { status: "read" },
        { status: "dropped" },
    ]);
    assert.equal(
        Object.values(COUNTS).reduce((sum, value) => sum + value, 0),
        4,
    );
});

test("stats reader: months without finishes stay at zero", () => {
    assert.equal(monthBars([0], [0])[0].share, 0);
});

test("stats reader: finish counts use readable singular and plural labels", () => {
    assert.equal(finishCountLabel(0), "0 finishes");
    assert.equal(finishCountLabel(1), "1 finish");
});

function settingsFixture(dom) {
    const BUTTONS = ["plan-budget", "display", "account"].map((name) => {
        const BUTTON = dom.createElement("button");
        BUTTON.className = "settings-section-tab";
        BUTTON.dataset.settingsSectionTarget = name;
        dom.document.body.append(BUTTON);
        return BUTTON;
    });
    const CARDS = ["plan-budget", "display", "account"].map((name) => {
        const CARD = dom.createElement("article");
        CARD.dataset.settingsSection = name;
        dom.document.body.append(CARD);
        return CARD;
    });
    dom.document.querySelectorAll = (selector) => {
        if (selector === ".settings-section-tab") {
            return BUTTONS;
        }
        if (selector === "[data-settings-section]") {
            return CARDS;
        }
        return [];
    };
    bindSettingsSectionTabs();
    return { buttons: BUTTONS, cards: CARDS };
}

test("settings reader: the default section is selected on entry", () => {
    withDom((dom) => {
        const SETTINGS = settingsFixture(dom);
        assert.equal(SETTINGS.buttons[0].getAttribute("aria-current"), "true");
        assert.equal(SETTINGS.cards[0].hidden, false);
        assert.equal(SETTINGS.cards[1].hidden, true);
    });
});

test("settings reader: selecting Display shows only its settings", () => {
    withDom((dom) => {
        const SETTINGS = settingsFixture(dom);
        SETTINGS.buttons[1].click();
        assert.equal(SETTINGS.cards[1].hidden, false);
        assert.equal(SETTINGS.cards[0].hidden, true);
        assert.equal(SETTINGS.buttons[1].getAttribute("aria-current"), "true");
    });
});

test("settings reader: switching sections leaves only one selected tab", () => {
    withDom((dom) => {
        const SETTINGS = settingsFixture(dom);
        SETTINGS.buttons[2].click();
        assert.deepEqual(
            SETTINGS.buttons.map((button) =>
                button.getAttribute("aria-current"),
            ),
            ["false", "false", "true"],
        );
    });
});

test("screen-reader user: Today progress fields and their unit are named", () => {
    assert.match(HTML, /id="todayPagesInput"[^>]*aria-label="Page reached"/u);
    assert.match(HTML, /id="todayPercentInput"[^>]*aria-label="% reached"/u);
    assert.match(
        HTML,
        /id="todayProgressUnit"[^>]*aria-label="Progress unit"/u,
    );
});

test("screen-reader user: percent entry explains its accepted range", () => {
    assert.match(
        HTML,
        /id="todayPercentInput"[\s\S]*?aria-describedby="todayPercentInputHint"/u,
    );
    assert.match(HTML, /id="todayPercentInputHint"[\s\S]*?0 to 100/u);
});

test("screen-reader user: dialog focus returns to its opener", () => {
    withDom((dom) => {
        const OPENER = dom.createElement("button");
        OPENER.isConnected = true;
        const DIALOG = dom.createElement("dialog");
        const INPUT = dom.createElement("input");
        DIALOG.append(INPUT);
        dom.document.body.append(OPENER, DIALOG);
        OPENER.focus();
        dom.document.activeElement = OPENER;
        DIALOG.close = () => {
            DIALOG.open = false;
            DIALOG.dispatch("close");
        };
        const FOCUS = bindDialogFocus(DIALOG, {
            initialFocusSelector: "input",
        });
        FOCUS.rememberOpener();
        FOCUS.focusInitialTarget();
        assert.equal(INPUT.focusCalls, 1);
        DIALOG.open = true;
        FOCUS.closeAndReturnFocus();
        assert.equal(OPENER.focusCalls, 2);
    });
});
