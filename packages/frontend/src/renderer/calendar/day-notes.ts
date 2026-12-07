/** Builds the block that says which books end, or are due, on a day. */

export interface DayNotes {
    readonly deadlines: readonly string[];
    readonly expected: readonly string[];
    readonly finished: readonly string[];
}

function note(
    icon: string,
    label: string,
    titles: readonly string[],
): HTMLElement[] {
    if (titles.length === 0) {
        return [];
    }
    const NOTE = document.createElement("div");
    NOTE.className = "day-note";
    const ICON = document.createElement("span");
    ICON.className = `icon ${icon}`;
    ICON.setAttribute("aria-hidden", "true");
    const PAIR = document.createElement("div");
    PAIR.className = "pair";
    const LABEL = document.createElement("span");
    LABEL.textContent = label;
    const TITLES = document.createElement("span");
    TITLES.className = "day-note-titles";
    TITLES.textContent = titles.join(", ");
    PAIR.append(LABEL, TITLES);
    NOTE.append(ICON, PAIR);
    return [NOTE];
}

/** Returns nothing on a day when no book ends or is due. */
export function dayNotesBlock(notes: DayNotes): HTMLElement[] {
    const NOTES = [
        ...note("icon-circle-check", "Finished", notes.finished),
        ...note("icon-book-check", "Expected finish", notes.expected),
        ...note("icon-flag", "Deadline", notes.deadlines),
    ];
    if (NOTES.length === 0) {
        return [];
    }
    const BLOCK = document.createElement("div");
    BLOCK.className = "item day-notes";
    BLOCK.append(...NOTES);
    return [BLOCK];
}
