/** Words sync results for readers. */

function bookCount(count: number, unit: string): string {
    if (count === 1) {
        return `1 ${unit}`;
    }
    return `${count} ${unit}s`;
}

/** Reports updated books, and any left alone because they changed since the review. */
export function koboImportMessage(batch: {
    failed: readonly string[];
    imported: number;
}): string {
    const MESSAGE = `Updated ${bookCount(batch.imported, "book")} from Kobo.`;
    if (batch.failed.length > 0) {
        return `${MESSAGE} Skipped books that changed, were removed, or were already up to date: ${batch.failed.join(", ")}. Choose Check now to try again.`;
    }
    return MESSAGE;
}

/** Reports source books whose progress could not be read. */
export function skippedRecordsMessage(
    count: number,
    sourceLabel: string,
): string {
    return `Skipped ${bookCount(count, `${sourceLabel} book`)} that couldn't be read.`;
}
