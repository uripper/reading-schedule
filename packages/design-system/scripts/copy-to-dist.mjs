/**
 * Puts the shared styles and fonts beside an app's unbundled build, for hosts
 * that serve `dist/` as files rather than through Vite.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const PACKAGE_ROOT = fileURLToPath(new URL("..", import.meta.url));
const PACKAGE_NAME = "@dedalus/design-system";
const COPY_FOLDER = "design-system";
const COPIED = ["styles", "fonts", "icons"];

/** Rewrites package imports in a stylesheet to the copy beside it. */
export function localImports(css) {
    return css.replaceAll(`"${PACKAGE_NAME}/`, `"./${COPY_FOLDER}/`);
}

/** Copies the package's styles, fonts, and icons into `<dist>/design-system/`. */
export function copyDesignSystem(dist) {
    for (const FOLDER of COPIED) {
        fs.cpSync(
            path.join(PACKAGE_ROOT, FOLDER),
            path.join(dist, COPY_FOLDER, FOLDER),
            { force: true, recursive: true },
        );
    }
}
