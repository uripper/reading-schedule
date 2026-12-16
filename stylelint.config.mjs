/** Validates CSS source without imposing selector naming or formatting rules. */
import { readFileSync } from "node:fs";

const MAX_STYLESHEET_LINES = 300;
const TOKENS = JSON.parse(
    readFileSync(
        new URL(
            "apps/bartleby/frontend/tokens/dtcg.tokens.json",
            import.meta.url,
        ),
        "utf8",
    ),
);
const BREAKPOINTS = Object.values(TOKENS.breakpoint)
    .map(({ $value }) => $value)
    .filter(Boolean);

/** The app's colors, type, and breakpoints come only from its palette and tokens. */
const DESIGN_SYSTEM_RULES = {
    "color-named": "never",
    "color-no-hex": true,
    "declaration-no-important": true,
    "declaration-property-value-allowed-list": {
        "border-radius": ["0", "50%"],
        font: ["inherit"],
        "font-family": ["inherit", /^var\(--app-font-/u],
        "font-size": ["inherit", /var\(--app-font-size-/u, /^calc\(100% \+/u],
        "font-weight": [/^var\(--app-weight-/u],
    },
    "declaration-property-value-disallowed-list": {
        "/.*/": [/var\(--color-/u],
    },
    "function-disallowed-list": [
        "/^(rgb|hsl)a?$/",
        "/^(ok)?(lab|lch)$/",
        "/^(color|color-mix|hwb)$/",
    ],
    "media-feature-name-value-allowed-list": { width: BREAKPOINTS },
};

/** Screens place buttons; only the button component sizes them. */
const BUTTON_SIZE_PROPERTIES = [
    /^(min-|max-)?(height|width|block-size|inline-size)$/u,
    /^padding/u,
    /^font-size$/u,
];

export default {
    plugins: ["./scripts/lint/stylesheet-lines.mjs"],
    rules: {
        "at-rule-disallowed-list": [["value"], { severity: "warning" }],
        "bartleby/stylesheet-lines": MAX_STYLESHEET_LINES,
        "block-no-empty": true,
        "color-no-invalid-hex": true,
        "media-type-no-deprecated": true,
    },
    overrides: [
        {
            files: [
                "apps/bartleby/frontend/styles.css",
                "apps/bartleby/frontend/styles/**/*.css",
                "packages/design-system/styles/**/*.css",
                "apps/bartleby/desktop/src/**/*.css",
            ],
            rules: DESIGN_SYSTEM_RULES,
        },
        {
            files: ["apps/bartleby/frontend/styles/screens/*.css"],
            rules: {
                "rule-selector-property-disallowed-list": {
                    "/\\.btn\\b/": BUTTON_SIZE_PROPERTIES,
                },
            },
        },
        {
            files: ["apps/bartleby/frontend/styles/palette.css"],
            rules: { "color-no-hex": null },
        },
        {
            files: ["packages/design-system/styles/fonts.css"],
            rules: { "declaration-property-value-allowed-list": null },
        },
    ],
};
