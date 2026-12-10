/** Exercises the custom checks used by the workspace lint commands. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import stylelint from "stylelint";
import functionBodyPlugin from "./function-body-lines.mjs";
import stylesheetLines from "./stylesheet-lines.mjs";

const LINE_LIMIT = 2;
const STYLESHEET_RULE = "bartleby/stylesheet-lines";

/** Runs the function visitor against source text and returns its reports. */
function functionReports(bodyText) {
    const REPORTS = [];
    const RULE = functionBodyPlugin.rules["function-body-lines"];
    const VISITOR = RULE.create({
        options: [LINE_LIMIT],
        report: (report) => REPORTS.push(report),
        sourceCode: { getText: () => bodyText },
    });
    VISITOR.FunctionDeclaration({ body: { type: "BlockStatement" } });
    return REPORTS;
}

test("function line limit counts the body and skips blank lines", () => {
    assert.deepEqual(functionReports("{\nfirst();\n\nsecond();\n}"), []);
    const [REPORT] = functionReports("{\nfirst();\nsecond();\nthird();\n}");
    assert.match(REPORT.message, /3 nonblank lines/u);
});

test("stylesheet line limit skips blanks and reports over-limit CSS", async () => {
    const CONFIG = {
        plugins: [stylesheetLines],
        rules: { [STYLESHEET_RULE]: LINE_LIMIT },
    };
    const ACCEPTED = await stylelint.lint({
        code: ".a {}\n\n.b {}\n",
        config: CONFIG,
    });
    const REJECTED = await stylelint.lint({
        code: ".a {}\n.b {}\n.c {}\n",
        config: CONFIG,
    });
    assert.equal(ACCEPTED.errored, false);
    assert.equal(REJECTED.errored, true);
    assert.equal(REJECTED.results[0].warnings[0].rule, STYLESHEET_RULE);
});

/** Lints one screen stylesheet's source with the workspace configuration. */
async function screenRules(code) {
    const ROOT = fileURLToPath(new URL("../../", import.meta.url));
    const { results } = await stylelint.lint({
        code,
        codeFilename: `${ROOT}apps/bartleby/frontend/styles/screens/sample.css`,
        configFile: `${ROOT}stylelint.config.mjs`,
        cwd: ROOT,
    });
    return results[0].warnings.map(({ rule }) => rule);
}

test("screen styles may not define colors, type, breakpoints, or button sizes", async () => {
    const REJECTED = [
        ".a { color: #fff; }",
        ".a { color: white; }",
        ".a { color: rgb(0 0 0); }",
        ".a { color: color-mix(in srgb, var(--app-text), var(--app-accent)); }",
        ".a { color: var(--color-pine); }",
        ".a { color: var(--app-text) !important; }",
        ".a { font-family: Georgia; }",
        ".a { font-size: 1rem; }",
        ".a { font-weight: 700; }",
        ".a { border-radius: 4px; }",
        ".a > .btn { min-height: 2rem; }",
        ".btn-a { padding-inline: 0; }",
        "@media (width <= 700px) { .a { margin: 0; } }",
    ];
    for (const CODE of REJECTED) {
        // oxlint-disable-next-line no-await-in-loop -- One source at a time.
        const RULES = await screenRules(CODE);
        assert.equal(RULES.length, 1, `${CODE} ${RULES}`);
    }
});

test("screen styles may use the design tokens", async () => {
    const CODE = `@media (width <= 920px) {
        .a {
            font-size: var(--app-font-size-label);
            font-weight: var(--app-weight-bold);
            color: var(--app-text);
            background: currentcolor;
            border-color: transparent;
        }
    }`;
    assert.deepEqual(await screenRules(CODE), []);
});
