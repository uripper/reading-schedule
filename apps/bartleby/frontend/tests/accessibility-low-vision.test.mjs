/** Noor, a low-vision specialist: text is legible, enlargeable, and never lost. */
import { expectInEveryView, PHONE, SMALLEST } from "./helpers/app-views.mjs";
import { inPage, prefer, startRealApp } from "./helpers/real-app.mjs";

/** WCAG 1.4.12: spacing a reader may impose without losing content. */
function spaceText() {
    const STYLE = document.createElement("style");
    STYLE.id = "readerSpacing";
    STYLE.textContent = `* { line-height: 1.5 !important;
        letter-spacing: 0.12em !important; word-spacing: 0.16em !important; }`;
    document.head.append(STYLE);
}

function scaleText(size) {
    document.documentElement.style.fontSize = size;
}

startRealApp();

expectInEveryView({
    "low-vision specialist: text stands out from what is behind it": [
        "color",
        "faintText",
    ],
    "low-vision specialist: hints inside fields are legible": [
        "color",
        "faintPlaceholders",
    ],
    "low-vision specialist: the edges of a field can be seen": [
        "color",
        "faintFields",
    ],
    "low-vision specialist: no text is under 16 pixels": [
        "layout",
        "smallText",
        16,
    ],
});

expectInEveryView(
    {
        "low-vision specialist: at 400% zoom nothing scrolls sideways": [
            "layout",
            "sidewaysOverflow",
        ],
        "low-vision specialist: at 400% zoom no text is cut off": [
            "layout",
            "clippedText",
        ],
    },
    { size: SMALLEST },
);

function expectTextScale(scale, options = {}) {
    expectInEveryView(
        {
            [`low-vision specialist: ${scale} text fits a phone's width`]: [
                "layout",
                "sidewaysOverflow",
            ],
            [`low-vision specialist: ${scale} text is not cut off on a phone`]:
                ["layout", "clippedText"],
            [`low-vision specialist: ${scale} text covers no control on a phone`]:
                ["layout", "coveredControls"],
        },
        {
            ...options,
            prepare: () => inPage(scaleText, scale),
            restore: () => inPage(scaleText, ""),
            size: PHONE,
        },
    );
}

expectTextScale("130%");
expectTextScale("200%", {
    todo: "Headings, figures, and navigation outgrow a phone from 150%",
});

expectInEveryView(
    {
        "dyslexic reader: looser text spacing cuts nothing off": [
            "layout",
            "clippedText",
        ],
        "dyslexic reader: looser text spacing does not widen a phone's page": [
            "layout",
            "sidewaysOverflow",
        ],
    },
    {
        prepare: () => inPage(spaceText),
        restore: () =>
            inPage(() => document.querySelector("#readerSpacing").remove()),
        size: PHONE,
    },
);

expectInEveryView(
    {
        "high-contrast user: icons, bars, and switches still show": [
            "color",
            "vanishedPaint",
        ],
        "high-contrast user: what is chosen still looks chosen": [
            "color",
            "unmarkedChoices",
        ],
        "high-contrast user: keyboard focus still shows": [
            "focus",
            "unmarkedFocus",
            { inSystemColors: true },
        ],
    },
    {
        prepare: () => prefer({ "forced-colors": "active" }),
        restore: () => prefer({}),
    },
);
