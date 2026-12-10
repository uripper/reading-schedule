/** Renders the Stats screen from a computed snapshot. */
import type { BookStatus, StatsSnapshot } from "../../types/types.ts";
import { createBookArtwork } from "../artwork/book-artwork.ts";
import type { BookArtwork } from "../artwork/book-artwork.ts";
import {
    BOOK_STATUS_DROPPED,
    BOOK_STATUS_IN_PROGRESS,
    BOOK_STATUS_READ,
    BOOK_STATUS_TO_READ,
    statusLabel,
} from "../books/status_catalog.ts";
import { el } from "../dom.ts";
import { finishTimeline } from "./timeline.ts";

interface Figure {
    readonly title: string;
    readonly value: string;
    readonly note: readonly (Node | string)[];
    readonly percent: number | null;
}

const STATUS_ORDER: BookStatus[] = [
    BOOK_STATUS_TO_READ,
    BOOK_STATUS_IN_PROGRESS,
    BOOK_STATUS_READ,
    BOOK_STATUS_DROPPED,
];

let emptyArtwork: BookArtwork | null = null;

function numberText(value: number): string {
    return new Intl.NumberFormat().format(value);
}

function textNode(
    tag: "h2" | "p" | "span",
    className: string,
    content: readonly (Node | string)[],
): HTMLElement {
    const node = document.createElement(tag);
    node.className = className;
    node.append(...content);
    return node;
}

/** The bar repeats a number already in the text, so it stays silent. */
function meter(className: string, value: number, max: number): HTMLElement {
    const node = document.createElement("progress");
    node.className = className;
    node.max = max;
    node.value = value;
    node.ariaHidden = "true";
    return node;
}

/** Says "2 planned remaining + 4 already read", each half wearing its bar's fill. */
function finishSplit(snapshot: StatsSnapshot): (Node | string)[] {
    const planned = Math.max(
        0,
        snapshot.projectedFinishCount - snapshot.finishedThisYearCount,
    );
    const read = snapshot.finishedThisYearCount;
    return [
        textNode("span", "stats-key stats-key-projected", [
            `${numberText(planned)} planned remaining +`,
        ]),
        " ",
        textNode("span", "stats-key stats-key-finished", [
            `${numberText(read)} already read`,
        ]),
    ];
}

function finishFigure(snapshot: StatsSnapshot): Figure {
    return {
        note: finishSplit(snapshot),
        percent: null,
        title: `Estimated finishes ${snapshot.year}`,
        value: numberText(snapshot.projectedFinishCount),
    };
}

function completionFigure(snapshot: StatsSnapshot): Figure {
    return {
        note: [
            `${numberText(snapshot.completedSessionsToDate)} of ${numberText(snapshot.scheduledSessionsToDate)} sessions complete`,
        ],
        percent: snapshot.completionRatePercent,
        title: "Completion rate",
        value: `${snapshot.completionRatePercent}%`,
    };
}

function minutesFigure(snapshot: StatsSnapshot): Figure {
    return {
        note: [
            `${numberText(snapshot.activeDaysYear)} active days, ${snapshot.currentStreakDays} day streak`,
        ],
        percent: null,
        title: `Reading minutes ${snapshot.year}`,
        value: numberText(snapshot.readingMinutesYear),
    };
}

function catalogFigure(snapshot: StatsSnapshot): Figure {
    return {
        note: [
            `${numberText(snapshot.booksStartedCount)} started across ${numberText(snapshot.totalBooks)} books`,
        ],
        percent: snapshot.averageProgressPercent,
        title: "Library progress",
        value: `${snapshot.averageProgressPercent.toFixed(1)}%`,
    };
}

function figureNode(figure: Figure): HTMLElement {
    const node = document.createElement("article");
    node.className = "item stats-figure";
    node.append(
        textNode("h2", "stats-label", [figure.title]),
        textNode("p", "stats-value", [figure.value]),
        textNode("p", "stats-note", figure.note),
    );
    if (figure.percent !== null) {
        node.append(meter("meter", figure.percent, 100));
    }
    return node;
}

function figureRow(snapshot: StatsSnapshot): HTMLElement {
    const row = document.createElement("div");
    row.className = "stats-figures";
    const figures = [
        finishFigure(snapshot),
        completionFigure(snapshot),
        minutesFigure(snapshot),
        catalogFigure(snapshot),
    ];
    row.append(...figures.map(figureNode));
    return row;
}

function statusRow(snapshot: StatsSnapshot, status: BookStatus): HTMLElement {
    const count = snapshot.statusBreakdown[status];
    const row = document.createElement("li");
    row.className = "stats-status-row";
    row.append(
        textNode("span", "stats-label", [statusLabel(status)]),
        textNode("span", "stats-value", [numberText(count)]),
        meter("meter meter-plain", count, snapshot.totalBooks),
    );
    return row;
}

function statusMix(snapshot: StatsSnapshot): HTMLElement {
    const article = document.createElement("article");
    article.className = "item stats-status";
    const list = document.createElement("ul");
    list.className = "stats-status-list";
    list.append(...STATUS_ORDER.map((status) => statusRow(snapshot, status)));
    article.append(textNode("h2", "section-title", ["Books by status"]), list);
    return article;
}

function stage(...panes: readonly HTMLElement[]): HTMLElement {
    const node = document.createElement("div");
    node.className = "stats-stage";
    node.append(...panes);
    return node;
}

/** Open country above the message, until there are books to count. */
function renderEmpty(root: HTMLElement): void {
    const canvas = document.createElement("canvas");
    canvas.className = "landscape-empty stats-artwork";
    canvas.ariaHidden = "true";
    const message = "Add books to see long-term reading stats.";
    root.replaceChildren(canvas, textNode("p", "empty", [message]));
    emptyArtwork = createBookArtwork(canvas);
    emptyArtwork.show(null);
}

/** Replaces the Stats screen's contents with the latest snapshot. */
export function renderStatsDashboard(snapshot: StatsSnapshot): void {
    const root = el("statsDashboard");
    emptyArtwork?.destroy();
    emptyArtwork = null;
    if (snapshot.totalBooks === 0) {
        renderEmpty(root);
        return;
    }
    root.replaceChildren(
        figureRow(snapshot),
        stage(finishTimeline(snapshot), statusMix(snapshot)),
    );
}
