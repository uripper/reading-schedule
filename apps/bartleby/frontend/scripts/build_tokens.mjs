import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(SCRIPT_DIR, "..");
const TOKEN_SOURCE_PATH = path.join(ROOT, "tokens", "dtcg.tokens.json");
const OUTPUT_CSS_PATH = path.join(ROOT, "styles", "generated", "tokens.css");
const COMPACT_BREAKPOINT = "breakpoint.compact";
const MOTION_TOKENS = ["motion.fast", "motion.base", "motion.slow"];
const ROOT_KEY = "$root";

function isObject(value) {
    if (value === null) {
        return false;
    }
    return typeof value === "object";
}

function isTokenLeaf(node) {
    if (!isObject(node)) {
        return false;
    }
    return Object.hasOwn(node, "$value");
}

function tokenBranchEntries(node) {
    return Object.entries(node).filter(
        ([key]) => key === ROOT_KEY || !key.startsWith("$"),
    );
}

/** Collects leaf values by dotted path; a `$root` leaf takes its group's path. */
function tokenEntries(node, readLeaf, pathParts = []) {
    if (!isObject(node)) {
        return [];
    }
    if (isTokenLeaf(node)) {
        const VALUE = readLeaf(node);
        return VALUE === undefined ? [] : [[pathParts.join("."), VALUE]];
    }
    return tokenBranchEntries(node).flatMap(([key, value]) => {
        const PARTS = key === ROOT_KEY ? pathParts : [...pathParts, key];
        return tokenEntries(value, readLeaf, PARTS);
    });
}

function cssVarName(tokenPath) {
    return `--app-${tokenPath.replaceAll(".", "-")}`;
}

/** Turns `{token.path}` references into the matching custom property. */
function cssValue(value, knownPaths) {
    return String(value).replaceAll(/\{([^}]+)\}/g, (_match, tokenPath) => {
        if (!knownPaths.has(tokenPath)) {
            throw new Error(`Unknown token alias: ${tokenPath}`);
        }
        return `var(${cssVarName(tokenPath)})`;
    });
}

function declarations(values, knownPaths, indent) {
    return [...values]
        .filter(([key]) => !key.startsWith("breakpoint."))
        .map(
            ([key, value]) =>
                `${indent}${cssVarName(key)}: ${cssValue(value, knownPaths)};`,
        );
}

function mediaRoot(query, lines) {
    return [`@media ${query} {`, "  :root {", ...lines, "  }", "}", ""];
}

function cssLines(source) {
    const VALUES = new Map(tokenEntries(source, (leaf) => leaf.$value));
    const COMPACT = new Map(
        tokenEntries(source, (leaf) => leaf.$extensions?.compact),
    );
    const STILL = MOTION_TOKENS.map((key) => [key, "0ms"]);
    return [
        "/* Auto-generated from tokens/dtcg.tokens.json. Do not edit by hand. */",
        ":root {",
        ...declarations(VALUES, VALUES, "  "),
        "}",
        "",
        ...mediaRoot(
            `(width <= ${VALUES.get(COMPACT_BREAKPOINT)})`,
            declarations(COMPACT, VALUES, "    "),
        ),
        ...mediaRoot(
            "(prefers-reduced-motion: reduce)",
            declarations(STILL, VALUES, "    "),
        ),
        ':root[data-reduce-motion="true"] {',
        ...declarations(STILL, VALUES, "  "),
        "}",
        "",
    ].join("\n");
}

function writeFile(filePath, content) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, content, "utf8");
}

const SOURCE = JSON.parse(fs.readFileSync(TOKEN_SOURCE_PATH, "utf8"));

writeFile(OUTPUT_CSS_PATH, cssLines(SOURCE));
process.stdout.write(
    `Built frontend tokens: ${path.relative(ROOT, OUTPUT_CSS_PATH)}\n`,
);
