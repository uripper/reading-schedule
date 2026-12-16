import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
    copyDesignSystem,
    localImports,
} from "@dedalus/design-system/scripts/copy-to-dist.mjs";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(path.join(SCRIPT_DIR, ".."));
const DIST = path.join(ROOT, "dist");
const STATIC_TARGETS = ["index.html", "styles.css", "styles"];
const ASSETS_SOURCE = path.join(ROOT, "public", "assets");
const ASSETS_DESTINATION = path.join(DIST, "assets");

function copyStaticTarget(target) {
    const SOURCE = path.join(ROOT, target);
    const DESTINATION = path.join(DIST, target);
    fs.cpSync(SOURCE, DESTINATION, { force: true, recursive: true });
}

fs.mkdirSync(DIST, { recursive: true });
for (const TARGET of STATIC_TARGETS) {
    copyStaticTarget(TARGET);
}
fs.cpSync(ASSETS_SOURCE, ASSETS_DESTINATION, { force: true, recursive: true });
copyDesignSystem(DIST);
const STYLESHEET = path.join(DIST, "styles.css");
fs.writeFileSync(STYLESHEET, localImports(fs.readFileSync(STYLESHEET, "utf8")));
