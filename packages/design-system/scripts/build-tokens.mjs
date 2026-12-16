#!/usr/bin/env node
/**
 * Turns an app's DTCG token file into `--app-*` custom properties, with compact
 * overrides and reduced-motion durations.
 *
 * Usage: build-tokens <tokens.json> <output.css>, paths relative to the caller.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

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

/**
 * Renders the token stylesheet for a DTCG source.
 *
 * @param source - Parsed DTCG token tree.
 * @param sourceLabel - Path named in the generated header.
 */
export function tokensCss(source, sourceLabel) {
    const VALUES = new Map(tokenEntries(source, (leaf) => leaf.$value));
    const COMPACT = new Map(
        tokenEntries(source, (leaf) => leaf.$extensions?.compact),
    );
    const STILL = MOTION_TOKENS.map((key) => [key, "0ms"]);
    return [
        `/* Auto-generated from ${sourceLabel}. Do not edit by hand. */`,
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

/** Builds the stylesheet named on the command line. */
function run(argumentsList) {
    const [SOURCE_PATH, OUTPUT_PATH] = argumentsList;
    if (SOURCE_PATH === undefined || OUTPUT_PATH === undefined) {
        throw new Error("Usage: build-tokens <tokens.json> <output.css>");
    }
    const SOURCE = JSON.parse(fs.readFileSync(SOURCE_PATH, "utf8"));
    writeFile(OUTPUT_PATH, tokensCss(SOURCE, SOURCE_PATH));
    process.stdout.write(`Built tokens: ${OUTPUT_PATH}\n`);
}

/** True when Node started this file, directly or through a package-manager link. */
function isEntryPoint() {
    const STARTED = process.argv[1];
    if (STARTED === undefined) {
        return false;
    }
    return fs.realpathSync(STARTED) === fileURLToPath(import.meta.url);
}

if (isEntryPoint()) {
    run(process.argv.slice(2));
}
