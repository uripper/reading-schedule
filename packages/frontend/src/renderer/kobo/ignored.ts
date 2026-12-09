/** Persists explicit exclusions by Kobo content ID, including future progress changes. */
import type {
    AppBootstrapContext,
    KoboRecord,
    Preferences,
    SyncRecord,
} from "@reading-schedule/contracts";
import { confirmAction } from "../confirm/action-confirm.ts";
import { saveKoboConfiguration } from "./configuration.ts";

/** Removes ignored source records before they can match, display, or import. */
export function visibleKoboRecords(
    records: readonly KoboRecord[],
    preferences: Partial<Preferences>,
): KoboRecord[] {
    const IGNORED = new Set(preferences.koboIgnoredContentIds ?? []);
    return records.filter((record) => !IGNORED.has(record.contentId));
}

/** Shows the lasting consequence before saving an exclusion. */
async function confirmKoboIgnore(record: SyncRecord): Promise<boolean> {
    return await confirmAction({
        confirmLabel: "Ignore book",
        confirmStyle: "danger",
        message: `Ignore “${record.title}”?`,
        title: "Ignore Kobo book?",
        warning:
            "Bartleby will stop showing this book and syncing its progress. You can't undo this in the app.",
    });
}

/** Persists an exclusion only after the user confirms the future-sync warning. */
export async function ignoreKoboRecord(
    context: AppBootstrapContext,
    record: SyncRecord,
    confirm: (record: SyncRecord) => Promise<boolean> = confirmKoboIgnore,
): Promise<boolean> {
    if (!(await confirm(record))) {
        return false;
    }
    await saveKoboConfiguration(context, {
        koboIgnoredContentIds: [
            ...new Set([
                ...(context.state.preferences.koboIgnoredContentIds ?? []),
                record.sourceId,
            ]),
        ],
    });
    return true;
}
