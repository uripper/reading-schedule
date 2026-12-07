/** Builds the label and value nodes shared by Schedule card metrics. */

/** Builds the first row of a metric. */
export function metricLabel(text: string): HTMLSpanElement {
    const LABEL = document.createElement("span");
    LABEL.className = "day-session-metric-label";
    LABEL.textContent = text;
    return LABEL;
}

/** Builds the figure on the second row of a metric. */
export function metricValue(text: string): HTMLElement {
    const VALUE = document.createElement("span");
    VALUE.className = "field-value day-session-metric-value";
    VALUE.textContent = text;
    return VALUE;
}

/** Sets a figure and its unit on one baseline. */
export function metricFigure(...nodes: HTMLElement[]): HTMLElement {
    const FIGURE = document.createElement("div");
    FIGURE.className = "field-figure day-session-figure";
    FIGURE.append(...nodes);
    return FIGURE;
}

/** Builds a read-only labeled value. */
export function sessionMetric(label: string, value: string): HTMLElement {
    const METRIC = document.createElement("div");
    METRIC.className = "pair day-session-metric";
    const VALUE = document.createElement("span");
    VALUE.className = "day-session-metric-text";
    VALUE.textContent = value;
    METRIC.append(metricLabel(label), VALUE);
    return METRIC;
}
