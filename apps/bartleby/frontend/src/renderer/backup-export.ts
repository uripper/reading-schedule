/** Saves a backup with the host's save screen or the browser's. */
import type { PlannerApi } from "../types/types.ts";

interface SaveFilePickerAcceptType {
    accept: Record<string, string[]>;
    description?: string;
}

interface SaveFilePickerOptions {
    suggestedName?: string;
    types?: SaveFilePickerAcceptType[];
}

interface SaveFilePickerWriter {
    close(): Promise<void>;
    write(data: string): Promise<void>;
}

interface SaveFilePickerHandle {
    createWritable(): Promise<SaveFilePickerWriter>;
}

type SavePickerFunction = (
    options?: SaveFilePickerOptions,
) => Promise<SaveFilePickerHandle>;
export type ExportSaveResult = "saved" | "downloaded" | "canceled";

function savePicker(): SavePickerFunction | null {
    const GLOBAL = globalThis as typeof globalThis & {
        showSaveFilePicker?: SavePickerFunction;
    };
    if (typeof GLOBAL.showSaveFilePicker !== "function") {
        return null;
    }
    return GLOBAL.showSaveFilePicker;
}

function pickerCanceled(error: unknown): boolean {
    return error instanceof DOMException && error.name === "AbortError";
}

function downloadArchive(fileName: string, payloadJson: string): void {
    const BLOB = new Blob([payloadJson], {
        type: "application/json",
    });
    const OBJECT_URL = URL.createObjectURL(BLOB);
    const LINK = document.createElement("a");
    LINK.download = fileName;
    LINK.href = OBJECT_URL;
    LINK.hidden = true;
    document.body.append(LINK);
    LINK.click();
    globalThis.setTimeout(() => {
        URL.revokeObjectURL(OBJECT_URL);
        LINK.remove();
    }, 0);
}

async function saveArchive(
    fileName: string,
    payloadJson: string,
): Promise<ExportSaveResult> {
    const SAVE_PICKER = savePicker();
    if (SAVE_PICKER === null) {
        downloadArchive(fileName, payloadJson);
        return "downloaded";
    }
    try {
        const HANDLE = await SAVE_PICKER({
            suggestedName: fileName,
            types: [
                {
                    accept: {
                        "application/json": [".json"],
                    },
                    description: "Bartleby backups",
                },
            ],
        });
        const WRITER = await HANDLE.createWritable();
        await WRITER.write(payloadJson);
        await WRITER.close();
        return "saved";
    } catch (error) {
        if (pickerCanceled(error)) {
            return "canceled";
        }
        throw error;
    }
}

/**
 * Exports the library to a file the reader chooses.
 * @param api - Host that reads, and may itself save, the backup.
 * @returns How the export ended.
 */
export async function exportBackup(
    api: Pick<PlannerApi, "exportAppData" | "saveAppData">,
): Promise<ExportSaveResult> {
    if (api.saveAppData !== undefined) {
        return (await api.saveAppData()) ? "saved" : "canceled";
    }
    const { fileName: FILE_NAME, payloadJson: PAYLOAD_JSON } =
        await api.exportAppData();
    return await saveArchive(FILE_NAME, PAYLOAD_JSON);
}
