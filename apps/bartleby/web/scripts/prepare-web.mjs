/**
 * Prepares the browser app build: derives the page from the shared frontend shell,
 * copies the frontend's assets, writes the security headers, and builds the Rust core
 * for the browser into `apps/bartleby/core/dist/`.
 *
 * `BARTLEBY_SUPABASE_URL` and `BARTLEBY_SUPABASE_PUBLISHABLE_KEY` pass through to the
 * core build; without them the app runs with account sync not configured.
 */
import fs from "node:fs";
import { env as ProcessEnvironment } from "node:process";
import { fileURLToPath } from "node:url";
import { prepareWasmToolchain, runTool } from "./wasm-toolchain.mjs";

const REPO_ROOT = fileURLToPath(new URL("../../../../", import.meta.url));
const WEB_ROOT = fileURLToPath(new URL("../", import.meta.url));
const CORE_ROOT = `${REPO_ROOT}apps/bartleby/core`;
const CORE_OUTPUT = `${CORE_ROOT}/dist`;
const FRONTEND_ROOT = `${REPO_ROOT}apps/bartleby/frontend`;
const STYLESHEET_LINE = '    <link rel="stylesheet" href="styles.css" />';
const ENTRY_LINE = '    <script type="module" src="/src/main.ts"></script>';
const OPEN_LIBRARY_ORIGIN = "https://openlibrary.org";

/** The frontend shell, with the web entry in place of the desktop scripts. */
function prepareShell() {
    const SOURCE = fs.readFileSync(`${FRONTEND_ROOT}/index.html`, "utf8");
    if (!SOURCE.includes(STYLESHEET_LINE)) {
        throw new Error(
            "apps/bartleby/frontend/index.html no longer has the stylesheet line the web shell replaces.",
        );
    }
    const SHELL = SOURCE.replace(STYLESHEET_LINE, ENTRY_LINE)
        .replace(/ {4}<script type="importmap">[\s\S]*? {4}<\/script>\n/g, "")
        .replace(
            '    <script type="module" src="renderer/app.js"></script>\n',
            "",
        )
        // Rooted, so the page finds its files when opened at /auth/callback.
        .replaceAll('="assets/', '="/assets/');
    fs.writeFileSync(`${WEB_ROOT}index.html`, SHELL);
    fs.cpSync(`${FRONTEND_ROOT}/public/assets`, `${WEB_ROOT}public/assets`, {
        recursive: true,
    });
}

/** The account server's origin, which the page talks to directly. */
function supabaseOrigin() {
    const URL_TEXT = ProcessEnvironment.BARTLEBY_SUPABASE_URL?.trim() ?? "";
    if (URL_TEXT === "") {
        return null;
    }
    try {
        return new URL(URL_TEXT).origin;
    } catch (error) {
        throw new Error(
            `BARTLEBY_SUPABASE_URL is not a URL: ${JSON.stringify(URL_TEXT)}`,
            { cause: error },
        );
    }
}

function contentSecurityPolicy() {
    const CONNECT_SOURCES = [
        "'self'",
        "data:",
        supabaseOrigin(),
        OPEN_LIBRARY_ORIGIN,
    ];
    return [
        "default-src 'self'",
        "script-src 'self' 'wasm-unsafe-eval'",
        "worker-src 'self'",
        `connect-src ${CONNECT_SOURCES.filter(Boolean).join(" ")}`,
        "img-src 'self' data: blob: https:",
        "style-src 'self'",
        "font-src 'self'",
        "frame-ancestors 'none'",
        "base-uri 'self'",
        "form-action 'self'",
    ].join("; ");
}

/** Cloudflare Pages reads `_headers` from the build output. */
function prepareHeaders() {
    const HEADERS = [
        "/*",
        `  Content-Security-Policy: ${contentSecurityPolicy()}`,
        "  X-Content-Type-Options: nosniff",
        "  Referrer-Policy: strict-origin-when-cross-origin",
        "",
    ].join("\n");
    fs.writeFileSync(`${WEB_ROOT}public/_headers`, HEADERS);
}

async function buildCore() {
    const TOOL_ENV = await prepareWasmToolchain(CORE_ROOT);
    runTool(
        "cargo",
        [
            "build",
            "--lib",
            "--locked",
            "--release",
            "--features",
            "wasm",
            "--target",
            "wasm32-unknown-unknown",
            "--manifest-path",
            `${CORE_ROOT}/Cargo.toml`,
        ],
        TOOL_ENV,
    );
    runTool(
        "wasm-bindgen",
        [
            "--target",
            "web",
            "--out-dir",
            CORE_OUTPUT,
            `${CORE_ROOT}/target/wasm32-unknown-unknown/release/bartleby_core.wasm`,
        ],
        TOOL_ENV,
    );
}

prepareShell();
prepareHeaders();
await buildCore();
