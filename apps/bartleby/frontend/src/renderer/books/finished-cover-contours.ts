/** A finished book's cover reveals contour lines around the pointer. */

interface CoverPoint {
    readonly x: string;
    readonly y: string;
}

const FULL_PERCENT = 100;

function percentAcross(offset: number, length: number): string {
    const PERCENT = (offset / Math.max(1, length)) * FULL_PERCENT;
    return `${Math.min(FULL_PERCENT, Math.max(0, PERCENT))}%`;
}

/** Locates the pointer inside a cover, as CSS percentages. */
export function coverPoint(
    rect: Pick<DOMRect, "height" | "left" | "top" | "width">,
    clientX: number,
    clientY: number,
): CoverPoint {
    return {
        x: percentAcross(clientX - rect.left, rect.width),
        y: percentAcross(clientY - rect.top, rect.height),
    };
}

/** Moves the contour lines with the pointer; CSS draws and hides them. */
export function bindFinishedCoverContours(button: HTMLElement): void {
    button.addEventListener("pointermove", (event) => {
        const POINT = coverPoint(
            button.getBoundingClientRect(),
            event.clientX,
            event.clientY,
        );
        button.style.setProperty("--contour-x", POINT.x);
        button.style.setProperty("--contour-y", POINT.y);
    });
}
