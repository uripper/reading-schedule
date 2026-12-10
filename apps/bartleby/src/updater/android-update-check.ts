/**
 * Turns the host's newer-release answer into an update candidate. Android has
 * no in-app updater, so installing opens the APK download and the system
 * installer takes over from there.
 */

import type { AppUpdateCandidate } from "@reading-schedule/contracts";

/** A release newer than the installed one, as the host reports it. */
export interface AndroidRelease {
    currentVersion: string;
    downloadUrl: string;
    notes: string;
    version: string;
}

/** Platform calls the check needs. */
export interface AndroidUpdateCheckOptions {
    /** The published release if newer than this one, or null. */
    findNewerRelease(this: void): Promise<AndroidRelease | null>;
    /** Opens a link outside the app. */
    openUrl(this: void, url: string): Promise<void>;
}

function releaseCandidate(
    release: AndroidRelease,
    openUrl: AndroidUpdateCheckOptions["openUrl"],
): AppUpdateCandidate {
    return {
        body: release.notes,
        close: async (): Promise<void> => {
            // Nothing is held open between the check and the download.
        },
        currentVersion: release.currentVersion,
        downloadAndInstall: async (): Promise<void> => {
            await openUrl(release.downloadUrl);
        },
        version: release.version,
    };
}

/**
 * Creates the update check for Android.
 * @param options - How to find a newer release and open its download.
 * @returns A check that yields a candidate, or null when up to date.
 */
export function androidUpdateCheck(
    options: AndroidUpdateCheckOptions,
): () => Promise<AppUpdateCandidate | null> {
    return async (): Promise<AppUpdateCandidate | null> => {
        const RELEASE = await options.findNewerRelease();
        return RELEASE === null
            ? null
            : releaseCandidate(RELEASE, options.openUrl);
    };
}
