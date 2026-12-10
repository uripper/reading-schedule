/** Pins how an app's unbundled build finds the shared styles and fonts. */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { copyDesignSystem, localImports } from "../scripts/copy-to-dist.mjs";

test("package imports point at the copy beside the stylesheet", () => {
    const CSS = [
        '@import "./styles/palette.css";',
        '@import "@dedalus/design-system/styles/components/button.css";',
    ].join("\n");
    assert.equal(
        localImports(CSS),
        [
            '@import "./styles/palette.css";',
            '@import "./design-system/styles/components/button.css";',
        ].join("\n"),
    );
});

test("styles, fonts, and icons land in dist/design-system where the stylesheets point", (context) => {
    const DIST = fs.mkdtempSync(path.join(os.tmpdir(), "design-dist-"));
    context.after(() => fs.rmSync(DIST, { force: true, recursive: true }));
    copyDesignSystem(DIST);
    const ROOT = path.join(DIST, "design-system");
    assert.ok(
        fs.existsSync(path.join(ROOT, "styles", "components", "button.css")),
    );
    assert.ok(fs.existsSync(path.join(ROOT, "fonts", "ruda-latin.woff2")));
    for (const SHEET of ["fonts.css", "icons.css"]) {
        const CSS = fs.readFileSync(path.join(ROOT, "styles", SHEET), "utf8");
        for (const [, URL_PATH] of CSS.matchAll(/url\("([^"]+)"\)/gu)) {
            assert.ok(
                fs.existsSync(path.join(ROOT, "styles", URL_PATH)),
                URL_PATH,
            );
        }
    }
});
