/** Covers what Today shows for the selected session and how it is edited. */
import assert from "node:assert/strict";
import test from "node:test";

import { openToday } from "./helpers/today-screen.mjs";

const KEY = (key) => ({ key, preventDefault: () => undefined });

function typeMinutes(today, text) {
    const INPUT = today.find("todayMinutesInput");
    INPUT.value = text;
    INPUT.oninput();
    return INPUT;
}

test("the panel names the book and where the session will end", (context) => {
    const TODAY = openToday(context, ["emma"]);
    const TEXT = (id) => TODAY.find(id).textContent;
    assert.equal(TEXT("todayBookTitle"), "emma title");
    assert.equal(TEXT("todayBookAuthor"), "emma author");
    assert.match(TEXT("todayAfterSessionGain"), /^\+\d+ pages?$/u);
    assert.equal(
        Number(TEXT("todayAfterSessionValue")),
        10 + Number.parseInt(TEXT("todayAfterSessionGain").slice(1), 10),
    );
    assert.equal(TEXT("todayRulerTotalText"), "100 pages");
    const MARK = TODAY.find("todayRulerMark");
    assert.equal(MARK.hidden, false);
    assert.ok(Number(MARK.style["--ruler-projected"]) > 10);
});

test("without a session the panel shows only a message", (context) => {
    const TODAY = openToday(context, []);
    assert.ok(TODAY.find("todayFocusPanel").classList.contains("is-empty"));
    assert.equal(TODAY.find("todayBookTitle").textContent, "No book selected");
    assert.equal(TODAY.find("todayRulerMark").hidden, true);
    assert.equal(TODAY.find("todayMinutesInput").disabled, true);
});

test("a scheduled session ends the empty state", (context) => {
    const TODAY = openToday(context, ["emma"]);
    assert.equal(
        TODAY.find("todayFocusPanel").classList.contains("is-empty"),
        false,
    );
    assert.equal(TODAY.find("todayMinutesInput").disabled, false);
});

test("the heading counts minutes, sessions, and streak", (context) => {
    const TODAY = openToday(context, ["emma", "dune"]);
    TODAY.draw(["emma"]);
    assert.equal(TODAY.find("todayGoalText").textContent, "15 / 30 min");
    assert.equal(TODAY.find("todayGoalMeter").value, 50);
    assert.equal(
        TODAY.find("headerSessionsStatus").textContent,
        "1 / 2 sessions",
    );
    assert.match(TODAY.find("streakText").textContent, /^\d+ days?$/u);
});

test("Enter saves planned minutes", (context) => {
    const TODAY = openToday(context, ["emma"]);
    typeMinutes(TODAY, "25").onkeydown(KEY("Enter"));
    assert.deepEqual(TODAY.savedMinutes, [25]);
});

test("leaving the field saves planned minutes once", (context) => {
    const TODAY = openToday(context, ["emma"]);
    const INPUT = typeMinutes(TODAY, "25");
    INPUT.onblur();
    INPUT.onblur();
    assert.deepEqual(TODAY.savedMinutes, [25]);
});

test("Escape restores planned minutes", (context) => {
    const TODAY = openToday(context, ["emma"]);
    const INPUT = typeMinutes(TODAY, "25");
    INPUT.onkeydown(KEY("Escape"));
    INPUT.onblur();
    assert.equal(INPUT.value, "15");
    assert.deepEqual(TODAY.savedMinutes, []);
});

test("leaving unusable minutes restores the planned ones", (context) => {
    const TODAY = openToday(context, ["emma"]);
    const INPUT = typeMinutes(TODAY, "abc");
    INPUT.onblur();
    assert.equal(INPUT.value, "15");
    assert.deepEqual(TODAY.savedMinutes, []);
});

test("minutes that did not change are not saved", (context) => {
    const TODAY = openToday(context, ["emma"]);
    typeMinutes(TODAY, "15").onkeydown(KEY("Enter"));
    assert.deepEqual(TODAY.savedMinutes, []);
});

test("minutes being typed survive a redraw", (context) => {
    const TODAY = openToday(context, ["emma"]);
    const INPUT = typeMinutes(TODAY, "25");
    TODAY.draw();
    assert.equal(INPUT.value, "25");
});

test("choosing a book in the itinerary shows it on the stage", (context) => {
    const TODAY = openToday(context, ["emma", "dune"]);
    const OTHER = TODAY.find("todayCarouselTrack").children[1];
    OTHER.onclick();
    assert.equal(
        TODAY.find("todayBookTitle").textContent,
        `${OTHER.dataset.bookId} title`,
    );
    assert.ok(OTHER.classList.contains("is-selected"));
});

test("a completed book is marked in the itinerary", (context) => {
    const TODAY = openToday(context, ["emma", "dune"]);
    TODAY.draw(["emma"]);
    const COMPLETE = TODAY.find("todayCarouselTrack").children.filter((item) =>
        item.classList.contains("is-done"),
    );
    assert.deepEqual(
        COMPLETE.map((item) => item.dataset.bookId),
        ["emma"],
    );
});

test("redrawing the same book keeps its cover in place", (context) => {
    const TODAY = openToday(context, ["emma"]);
    const HOLDER = TODAY.find("todayStageCover");
    const [COVER] = HOLDER.children;
    TODAY.draw();
    assert.deepEqual(HOLDER.children, [COVER]);
    assert.equal(COVER.classList.contains("is-leaving"), false);
});

test("the old cover leaves the stage as the new one arrives", (context) => {
    const TODAY = openToday(context, ["emma", "dune"]);
    const HOLDER = TODAY.find("todayStageCover");
    const [OLD] = HOLDER.children;
    TODAY.find("todayCarouselTrack").children[1].onclick();
    assert.equal(HOLDER.children.length, 2);
    assert.ok(OLD.classList.contains("is-leaving"));
    OLD.dispatch("animationend");
    assert.equal(HOLDER.children.length, 1);
    assert.notEqual(HOLDER.children[0], OLD);
});
