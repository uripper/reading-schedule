/**
 * Runs the built app in Chromium, so a test meets the same interface a reader
 * does. Like the layout tests, these need BARTLEBY_CHROME to name a browser.
 */
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { env } from "node:process";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";

import { appLibrary } from "./app-library.mjs";
import { openBrowser } from "./mobile-browser.mjs";

const ENABLED = Boolean(env.BARTLEBY_CHROME);
const DIST = fileURLToPath(new URL("../../dist/", import.meta.url));
const PAGE_CHECKS = fileURLToPath(new URL("./page/", import.meta.url));
const CHECKS_PATH = "/checks/";
const START_TIMEOUT_MS = 15_000;
const SETTLE_MS = 350;
const DESKTOP = { width: 1280, height: 900 };
const CONTENT_TYPES = {
    ".css": "text/css",
    ".html": "text/html",
    ".js": "text/javascript",
    ".mjs": "text/javascript",
    ".svg": "image/svg+xml",
    ".woff2": "font/woff2",
};
export const SCREENS = ["today", "books", "schedule", "stats", "settings"];

let browser;
let server;

const pause = (milliseconds) =>
    new Promise((resolve) => setTimeout(resolve, milliseconds));

async function serve(request, response) {
    const { pathname: PATH } = new URL(request.url, "http://localhost");
    const FILE = PATH.startsWith(CHECKS_PATH)
        ? join(PAGE_CHECKS, PATH.slice(CHECKS_PATH.length))
        : join(DIST, normalize(PATH));
    try {
        const BODY = await readFile(FILE);
        response.setHeader(
            "Content-Type",
            CONTENT_TYPES[extname(FILE)] ?? "application/octet-stream",
        );
        response.end(BODY);
    } catch {
        response.statusCode = 404;
        response.end();
    }
}

async function startServer() {
    const SERVER = createServer(serve);
    await new Promise((resolve) => {
        SERVER.listen(0, "127.0.0.1", resolve);
    });
    return SERVER;
}

/** Stands in for the desktop host. Runs in the page, before the app. */
function installHost(library) {
    const REFUSE = async () => {
        throw new Error("Not available in tests");
    };
    globalThis.plannerApi = {
        defaultSettings: REFUSE,
        downloadCover: async (url) => url ?? "",
        exportAppData: REFUSE,
        generate: async () => ({
            schedule: library.last_result.schedule,
            summary: library.last_result.summary,
        }),
        importAppData: REFUSE,
        loadState: async () => ({ source: "sqlite", state: library }),
        nativeZoom: false,
        resolveCoverSrc: (src) => src ?? "",
        saveState: async () => ({ ok: true }),
        saveUploadedCover: REFUSE,
        searchBooks: async () => [],
        zoomIn: REFUSE,
        zoomOut: REFUSE,
        zoomReset: REFUSE,
    };
}

async function loadApp(client, library) {
    const { port: PORT } = server.address();
    await client.command("Page.enable");
    await emulate(client.command, {});
    await client.command("Page.addScriptToEvaluateOnNewDocument", {
        source: `(${installHost})(${JSON.stringify(library)})`,
    });
    await client.command("Page.navigate", {
        url: `http://127.0.0.1:${PORT}/index.html`,
    });
}

async function waitForApp(deadline = Date.now() + START_TIMEOUT_MS) {
    const READY = await browser.evaluate(
        `document.readyState === "complete" &&
            document.querySelector("#mainContent")?.getAttribute("aria-busy") === "false"`,
    );
    if (!READY) {
        if (Date.now() > deadline) {
            throw new Error("The app did not start");
        }
        await pause(100);
        await waitForApp(deadline);
    }
}

/** Starts the app before a file's tests and stops it after them. */
export function startRealApp(library = appLibrary()) {
    before(async () => {
        if (ENABLED) {
            server = await startServer();
            browser = await openBrowser((client) => loadApp(client, library));
            await waitForApp();
        }
    });
    after(async () => {
        await browser?.close();
        server?.close();
    });
}

/** Runs a function inside the page with plain-data arguments. */
export async function inPage(run, ...args) {
    return await browser.evaluate(
        `(${run})(${args.map((value) => JSON.stringify(value)).join(",")})`,
    );
}

/** Runs a check from `helpers/page/` inside the page. */
export async function check(module, name, ...args) {
    return await browser.evaluate(
        `import("${CHECKS_PATH}${module}.mjs").then((checks) =>
            checks.${name}(${args.map((value) => JSON.stringify(value)).join(",")}))`,
    );
}

/** Closes menus and dialogs as a reader would. */
async function dismiss() {
    await press("Escape", { keyCode: 27 });
    await inPage(() => {
        document.body.dispatchEvent(
            new PointerEvent("pointerdown", { bubbles: true }),
        );
        for (const DIALOG of document.querySelectorAll("dialog[open]")) {
            DIALOG.close();
        }
    });
}

/** Closes anything open and shows one screen at a window size. */
export async function showScreen(screen, size = DESKTOP) {
    await browser.viewport(size.width, size.height);
    await dismiss();
    await inPage((name) => {
        document.querySelector(`.tabs [data-tab="${name}"]`).click();
        scrollTo(0, 0);
    }, screen);
    await pause(SETTLE_MS);
}

/** Clicks an element and waits for the interface to settle. */
export async function click(selector) {
    await inPage((target) => {
        const ELEMENT = document.querySelector(target);
        ELEMENT.focus();
        ELEMENT.click();
    }, selector);
    await pause(SETTLE_MS);
}

/** Presses a real key, so focus and :focus-visible behave as for a reader. */
export async function press(key, { code = key, keyCode, modifiers = 0 } = {}) {
    const KEY = {
        code,
        key,
        modifiers,
        windowsVirtualKeyCode: keyCode,
    };
    await browser.command("Input.dispatchKeyEvent", {
        ...KEY,
        type: "keyDown",
        ...(key === "Enter" && { text: "\r" }),
    });
    await browser.command("Input.dispatchKeyEvent", { ...KEY, type: "keyUp" });
}

export async function pressTab() {
    await press("Tab", { keyCode: 9 });
}

export async function pressEscape() {
    await press("Escape", { keyCode: 27 });
    await pause(SETTLE_MS);
}

/** Emulates an operating-system preference, such as reduced motion. */
export async function prefer(features) {
    await emulate(browser.command, features);
}

/** Motion is off unless a test asks, so that nothing is measured half-way. */
async function emulate(command, features) {
    await command("Emulation.setEmulatedMedia", {
        features: Object.entries({
            "prefers-reduced-motion": "reduce",
            ...features,
        }).map(([name, value]) => ({
            name,
            value,
        })),
    });
}

/** What assistive technology is told: the role and name of every control. */
export async function accessibilityTree() {
    const { result: RESULT } = await browser.command(
        "Accessibility.getFullAXTree",
    );
    return RESULT.nodes
        .filter((node) => !node.ignored)
        .map((node) => ({
            backendId: node.backendDOMNodeId,
            name: node.name?.value ?? "",
            role: node.role?.value ?? "",
        }));
}

/** The markup of a node from the accessibility tree, to name it in a failure. */
export async function markupOf(backendNodeId) {
    const { result: RESULT } = await browser.command("DOM.getOuterHTML", {
        backendNodeId,
    });
    return RESULT?.outerHTML.slice(0, 160) ?? "";
}

/** Registers a test; a `todo` one reports what it finds without failing. */
export function appTest(name, run, { todo = false } = {}) {
    test(name, { skip: !ENABLED, todo }, run);
}

/** Turns on a touch screen, which also makes the pointer coarse. */
export async function touch(enabled) {
    await browser.command("Emulation.setTouchEmulationEnabled", {
        enabled,
        maxTouchPoints: 5,
    });
}
