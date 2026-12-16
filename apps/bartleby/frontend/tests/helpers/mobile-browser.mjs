import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { env } from "node:process";
import { pathToFileURL } from "node:url";

import { openBrowser as openChromium, pause } from "@dedalus/browser-testing";

async function createFixture(directory) {
    // The built frontend: its stylesheet resolves without a bundler.
    const DIST = new URL("../../dist/", import.meta.url);
    const SOURCE = await readFile(new URL("index.html", DIST), "utf8");
    const BASE = `<base href="${DIST.href}">`;
    const HTML = SOURCE.replace("<head>", `<head>${BASE}`)
        .replace(/<script type="importmap">[\s\S]*?<\/script>/, "")
        .replace(/<script type="module" src="renderer\/app.js"><\/script>/, "")
        .replace(
            "</head>",
            "<style>#appLoadingOverlay{display:none!important}</style></head>",
        );
    const FILE = join(directory, "mobile-fixture.html");
    await writeFile(FILE, HTML);
    return pathToFileURL(FILE).href;
}

/** Runs layout assertions against the real frontend HTML and CSS in Chromium. */
export async function openMobileBrowser() {
    return await openBrowser(async (client, directory) => {
        const URL = await createFixture(directory);
        await client.command("Page.navigate", { url: URL });
        await pause(250);
    });
}

/** Starts the Chromium named by BARTLEBY_CHROME and lets the caller load a page into it. */
export const openBrowser = (load) => openChromium(env.BARTLEBY_CHROME, load);
