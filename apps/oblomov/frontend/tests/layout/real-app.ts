/**
 * Runs the built app (`dist/`) in real Chromium, so layout tests measure what a user sees. They run only
 * when OBLOMOV_CHROME names a Chromium binary; `pnpm run test:layout` builds first.
 */
import { readFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import { extname, join, normalize } from "node:path";
import { env } from "node:process";
import { fileURLToPath } from "node:url";
import {
    type BrowserControls,
    openBrowser,
    pause,
} from "@dedalus/browser-testing";
import { afterAll, beforeAll } from "vite-plus/test";

export const CHROME = env.OBLOMOV_CHROME ?? "";
export const PHONE = { width: 360, height: 800 };
export const DESKTOP = { width: 1280, height: 900 };
const DIST = fileURLToPath(new URL("../../dist/", import.meta.url));
const TYPES: Record<string, string> = {
    ".css": "text/css",
    ".html": "text/html",
    ".js": "text/javascript",
    ".svg": "image/svg+xml",
    ".woff2": "font/woff2",
};
const SETTLE_MS = 200;

let browser: BrowserControls | undefined;
let server: Server | undefined;
let loads = 0;

function serve(): Promise<Server> {
    const http = createServer((request, response) => {
        const path = new URL(request.url ?? "/", "http://localhost").pathname;
        const file = join(DIST, normalize(path === "/" ? "/index.html" : path));
        readFile(file)
            .then((body) => {
                response.setHeader(
                    "Content-Type",
                    TYPES[extname(file)] ?? "application/octet-stream",
                );
                response.end(body);
            })
            .catch(() => {
                response.statusCode = 404;
                response.end();
            });
    });
    return new Promise((resolve) => {
        http.listen(0, "127.0.0.1", () => resolve(http));
    });
}

function origin(): string {
    const address = server?.address();
    if (!address || typeof address === "string") {
        throw new Error("startRealApp() first");
    }
    return `http://127.0.0.1:${address.port}`;
}

/** Starts the server and browser before a file's tests and stops them after. */
export function startRealApp(): void {
    beforeAll(async () => {
        server = await serve();
        browser = await openBrowser(CHROME, async (client) => {
            await client.command("Page.enable");
            await client.command("Page.navigate", {
                url: `${origin()}/index.html`,
            });
            await pause(300);
        });
    }, 30_000);
    afterAll(async () => {
        await browser?.close();
        server?.close();
    });
}

/** Opens `route` with `data` saved on the device, at a window size. */
export async function show(
    route: string,
    data: object,
    size: { width: number; height: number } = PHONE,
): Promise<void> {
    if (!browser) {
        throw new Error("startRealApp() first");
    }
    await browser.viewport(size.width, size.height);
    await browser.evaluate(
        `localStorage.setItem("oblomov", ${JSON.stringify(JSON.stringify(data))})`,
    );
    loads += 1;
    await browser.command("Page.navigate", {
        url: `${origin()}/index.html?load=${loads}#${route}`,
    });
    await pause(SETTLE_MS * 2);
}

/** Runs `run` in the page with plain-data arguments and returns its result. */
export async function inPage<T>(
    run: (...args: never[]) => T,
    ...args: unknown[]
): Promise<T> {
    if (!browser) {
        throw new Error("startRealApp() first");
    }
    return (await browser.evaluate(
        `(${run.toString()})(${args.map((value) => JSON.stringify(value)).join(",")})`,
    )) as T;
}

/** Clicks the first element matching `selector` whose text includes `text`, then lets the screen settle. */
export async function click(selector: string, text = ""): Promise<void> {
    await inPage(
        (target: string, words: string) => {
            const element = [
                ...document.querySelectorAll<HTMLElement>(target),
            ].find((item) => item.textContent.includes(words));
            element?.click();
        },
        selector,
        text,
    );
    await pause(SETTLE_MS);
}

/** The whole page as a PNG, for a person to look at what a test measured. */
export async function screenshot(): Promise<Buffer> {
    if (!browser) {
        throw new Error("startRealApp() first");
    }
    const shot = (await browser.command("Page.captureScreenshot", {
        format: "png",
        captureBeyondViewport: true,
    })) as { result: { data: string } };
    return Buffer.from(shot.result.data, "base64");
}

/** Opens the folded group whose heading includes `text`; an open one stays open. */
export async function expand(text: string): Promise<void> {
    await inPage((words: string) => {
        const toggle = [
            ...document.querySelectorAll<HTMLElement>(".group-toggle"),
        ].find(
            (item) =>
                item.textContent.includes(words) &&
                item.getAttribute("aria-expanded") === "false",
        );
        toggle?.click();
    }, text);
    await pause(SETTLE_MS);
}
