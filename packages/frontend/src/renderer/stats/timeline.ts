/** Renders the year's finishes as one bar per month. */
import type { StatsSnapshot } from "../../types/types.ts";
import { monthBars } from "./month-bars.ts";
import type { MonthBar } from "./month-bars.ts";

/** Converts finish count to singular/plural label text. */
export function finishCountLabel(count: number): string {
    return count === 1 ? `${count} finish` : `${count} finishes`;
}

function span(className: string, text = ""): HTMLSpanElement {
    const node = document.createElement("span");
    node.className = className;
    node.textContent = text;
    return node;
}

function segment(className: string, books: number): HTMLSpanElement[] {
    if (books === 0) {
        return [];
    }
    const node = span(`timeline-segment ${className}`);
    node.style.flexGrow = String(books);
    return [node];
}

function barNode(bar: MonthBar): HTMLElement {
    const node = span("timeline-bar");
    node.style.setProperty("--share", String(bar.share));
    node.append(
        span("timeline-count", String(bar.count)),
        ...segment("is-projected", bar.projected),
        ...segment("is-finished", bar.finished),
        span("timeline-tip", finishCountLabel(bar.count)),
    );
    return node;
}

function monthName(date: Date, month: "narrow" | "short"): string {
    return new Intl.DateTimeFormat(undefined, { month }).format(date);
}

function monthNode(bar: MonthBar, date: Date): HTMLElement {
    const name = monthName(date, "short");
    const node = document.createElement("div");
    node.className = "timeline-month";
    node.classList.toggle("is-zero", bar.count === 0);
    node.tabIndex = 0;
    node.role = "img";
    node.ariaLabel = `${name}: ${finishCountLabel(bar.count)}`;
    const track = span("timeline-track");
    track.append(barNode(bar));
    node.append(
        track,
        span("timeline-name", name),
        span("timeline-initial", monthName(date, "narrow")),
    );
    return node;
}

/** Builds the finish timeline: a bar as tall as each month's finishes. */
export function finishTimeline(snapshot: StatsSnapshot): HTMLElement {
    const article = document.createElement("article");
    article.className = "item stats-timeline";
    const heading = document.createElement("h2");
    heading.className = "section-title";
    heading.textContent = `Finish Timeline ${snapshot.year}`;
    const chart = document.createElement("div");
    chart.className = "timeline-chart";
    const bars = monthBars(snapshot.monthlyFinishes, snapshot.monthlyFinished);
    for (const [month, bar] of bars.entries()) {
        chart.append(monthNode(bar, new Date(snapshot.year, month, 1)));
    }
    article.append(heading, chart);
    return article;
}
