/** Hosts without browser downloads save backups through their own save screen. */
import assert from "node:assert/strict";
import test from "node:test";

import { exportBackup } from "../dist/renderer/backup-export.js";

const BACKUP = { fileName: "bartleby-backup.json", payloadJson: "{}" };

function host(saveAppData) {
    const CALLS = { exported: 0 };
    return {
        CALLS,
        api: {
            exportAppData: async () => {
                CALLS.exported += 1;
                return BACKUP;
            },
            ...(saveAppData && { saveAppData }),
        },
    };
}

test("a host with its own save screen saves the backup itself", async () => {
    const { api, CALLS } = host(async () => true);
    assert.equal(await exportBackup(api), "saved");
    assert.equal(CALLS.exported, 0);
});

test("leaving the save screen cancels the export", async () => {
    const { api } = host(async () => false);
    assert.equal(await exportBackup(api), "canceled");
});

test("other hosts save with the browser's file picker", async (context) => {
    const WRITTEN = [];
    globalThis.showSaveFilePicker = async () => ({
        createWritable: async () => ({
            close: async () => undefined,
            write: async (text) => WRITTEN.push(text),
        }),
    });
    context.after(() => delete globalThis.showSaveFilePicker);
    const { api } = host();
    assert.equal(await exportBackup(api), "saved");
    assert.deepEqual(WRITTEN, [BACKUP.payloadJson]);
});
