/**
 * Headless Chromium driven over the DevTools protocol: launch it, load a page, run code in the page, and
 * set the window size. Apps build their layout tests on this.
 */
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";

export const pause = (milliseconds) =>
    new Promise((resolve) => setTimeout(resolve, milliseconds));

async function debugPort(profile, attempts = 80) {
    try {
        const ACTIVE_PORT = await readFile(
            join(profile, "DevToolsActivePort"),
            "utf8",
        );
        return Number(ACTIVE_PORT.split("\n")[0]);
    } catch {
        if (attempts <= 0) {
            throw new Error("Chromium did not open a debugging port");
        }
        await pause(100);
        return debugPort(profile, attempts - 1);
    }
}

function socketCommands(socket) {
    let nextId = 1;
    const PENDING = new Map();
    socket.addEventListener("message", (event) => {
        const MESSAGE = JSON.parse(event.data);
        const RESOLVE = PENDING.get(MESSAGE.id);
        if (RESOLVE) {
            PENDING.delete(MESSAGE.id);
            RESOLVE(MESSAGE);
        }
    });
    return {
        command(method, params = {}) {
            const ID = nextId;
            nextId += 1;
            return new Promise((resolve) => {
                PENDING.set(ID, resolve);
                socket.send(JSON.stringify({ id: ID, method, params }));
            });
        },
        close() {
            socket.close();
        },
    };
}

async function connect(port) {
    const TARGETS = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
    const PAGE = TARGETS.find((target) => target.type === "page");
    if (!PAGE) {
        throw new Error("Chromium did not create a page");
    }
    const SOCKET = new WebSocket(PAGE.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
        SOCKET.addEventListener("open", resolve, { once: true });
        SOCKET.addEventListener("error", reject, { once: true });
    });
    return socketCommands(SOCKET);
}

function launchChrome(chrome, directory) {
    return spawn(
        chrome,
        [
            "--headless",
            "--no-sandbox",
            "--disable-gpu",
            "--allow-file-access-from-files",
            "--remote-allow-origins=*",
            "--remote-debugging-port=0",
            `--user-data-dir=${directory}`,
            "about:blank",
        ],
        { detached: true, stdio: "ignore" },
    );
}

/** Whether any process of Chromium's group is still running. */
function isGroupAlive(chrome) {
    try {
        process.kill(-chrome.pid, 0);
        return true;
    } catch {
        return false;
    }
}

async function groupExit(chrome, attempts = 100) {
    if (attempts > 0 && isGroupAlive(chrome)) {
        await pause(20);
        await groupExit(chrome, attempts - 1);
    }
}

/**
 * Stops Chromium and removes its profile. Its helper processes outlive the
 * browser process and write to the profile, so all of them must exit first.
 */
async function discardBrowser(chrome, directory) {
    if (chrome.pid !== undefined && isGroupAlive(chrome)) {
        process.kill(-chrome.pid, "SIGKILL");
        await groupExit(chrome);
    }
    await rm(directory, { recursive: true, force: true });
}

function browserControls(client, chrome, directory) {
    return {
        async evaluate(expression) {
            const RESPONSE = await client.command("Runtime.evaluate", {
                expression,
                returnByValue: true,
                awaitPromise: true,
            });
            if (RESPONSE.result.exceptionDetails) {
                throw new Error(RESPONSE.result.exceptionDetails.text);
            }
            return RESPONSE.result.result.value;
        },
        async viewport(width, height = 800) {
            await client.command("Emulation.setDeviceMetricsOverride", {
                width,
                height,
                deviceScaleFactor: 1,
                mobile: true,
            });
            await pause(30);
        },
        command: client.command,
        async close() {
            client.close();
            await discardBrowser(chrome, directory);
        },
    };
}

/** Starts the Chromium at `chrome` and lets the caller load a page into it. */
export async function openBrowser(chrome, load) {
    const DIRECTORY = await mkdtemp(join(tmpdir(), "dedalus-browser-test-"));
    const CHROME = launchChrome(chrome, DIRECTORY);
    try {
        const PORT = await debugPort(DIRECTORY);
        const CLIENT = await connect(PORT);
        await load(CLIENT, DIRECTORY);
        return browserControls(CLIENT, CHROME, DIRECTORY);
    } catch (error) {
        await discardBrowser(CHROME, DIRECTORY);
        throw error;
    }
}
