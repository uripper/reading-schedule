/** Every --app-* value the imported stylesheets use is defined by Oblomov's tokens. */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vite-plus/test";

const FRONTEND = path.join(import.meta.dirname, "..");
const DESIGN_SYSTEM = path.join(
    FRONTEND,
    "..",
    "..",
    "..",
    "packages",
    "design-system",
);
const PACKAGE_PREFIX = "@dedalus/design-system/";

function importedFiles(): string[] {
    const ENTRY = readFileSync(path.join(FRONTEND, "styles.css"), "utf8");
    return [...ENTRY.matchAll(/@import "([^"]+)";/gu)].map(([, target = ""]) =>
        target.startsWith(PACKAGE_PREFIX)
            ? path.join(DESIGN_SYSTEM, target.slice(PACKAGE_PREFIX.length))
            : path.join(FRONTEND, target),
    );
}

const names = (css: string, pattern: RegExp) =>
    new Set([...css.matchAll(pattern)].map(([, name]) => name));

describe("tokens", () => {
    it("define every --app-* value the stylesheets use", () => {
        const CSS = importedFiles()
            .map((file) => readFileSync(file, "utf8"))
            .join("\n");
        const DEFINED = names(CSS, /(--app-[\w-]+)\s*:/gu);
        const USED = names(CSS, /var\((--app-[\w-]+)/gu);
        expect(USED.size).toBeGreaterThan(40);
        expect([...USED].filter((name) => !DEFINED.has(name))).toEqual([]);
    });
});
