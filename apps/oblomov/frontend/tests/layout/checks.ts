/**
 * Measurements a designer would take, run inside the page by `inPage`. Each function stands alone,
 * since only its own source reaches the browser. Each returns a list of what is wrong, empty when fine.
 */

/** Elements that stick out past the window's sides, and the page's own sideways scroll. */
export function sidewaysOverflow(): string[] {
    const width = document.documentElement.clientWidth;
    const name = (el: Element) =>
        `${el.localName}.${[...el.classList].join(".")} "${el.textContent.trim().slice(0, 30)}"`;
    const out = [...document.querySelectorAll("main *")]
        .filter((el) => {
            const box = el.getBoundingClientRect();
            return box.width > 0 && (box.right > width + 1 || box.left < -1);
        })
        .map(name);
    const page = document.documentElement.scrollWidth;
    return page > width + 1
        ? [...out, `page is ${page}px wide in ${width}px`]
        : out;
}

/** Buttons and links whose words run past their edges. */
export function spillingText(): string[] {
    return [
        ...document.querySelectorAll<HTMLElement>(
            "main button, main .btn, nav a",
        ),
    ]
        .filter((el) => el.getBoundingClientRect().width > 0)
        .flatMap((el) => {
            const range = document.createRange();
            range.selectNodeContents(el);
            const words = range.getBoundingClientRect();
            const box = el.getBoundingClientRect();
            return words.left < box.left - 1 || words.right > box.right + 1
                ? [
                      `"${el.textContent.trim()}" needs ${Math.round(words.width)}px in ${Math.round(box.width)}px`,
                  ]
                : [];
        });
}

/** Radio buttons and checkboxes too small to see as a box (under 16px either way). */
export function invisibleChoices(): string[] {
    return [
        ...document.querySelectorAll<HTMLInputElement>(
            'main input[type="radio"], main input[type="checkbox"]',
        ),
    ]
        .filter((el) => el.getClientRects().length > 0)
        .filter((el) => {
            const box = el.getBoundingClientRect();
            return box.width < 16 || box.height < 16;
        })
        .map((el) => {
            const box = el.getBoundingClientRect();
            return `${el.name || el.getAttribute("aria-label")} is ${box.width}×${box.height}px`;
        });
}

/** Rows meant to sit on one line (`selector`) whose parts wrapped onto another line. */
export function wrappedRows(selector: string): string[] {
    return [...document.querySelectorAll(selector)].flatMap((row) => {
        const parts = [...row.children].filter(
            (child) => child.getBoundingClientRect().height > 0,
        );
        const middles = parts.map((part) => {
            const box = part.getBoundingClientRect();
            return box.top + box.height / 2;
        });
        const lowest = Math.max(
            ...parts.map((part) => part.getBoundingClientRect().top),
        );
        const highestBottom = Math.min(
            ...parts.map((part) => part.getBoundingClientRect().bottom),
        );
        return parts.length > 1 && lowest >= highestBottom
            ? [
                  `${row.className} wrapped: ${middles.map(Math.round).join(", ")}`,
              ]
            : [];
    });
}

/** Groups (`selector`) that sit closer to each other than their own parts do, so nothing reads as a group. */
export function looseGroups(selector: string): string[] {
    const groups = [...document.querySelectorAll(selector)].filter(
        (el) => el.getBoundingClientRect().height > 0,
    );
    const inner = Math.max(
        0,
        ...groups.flatMap((group) => {
            const parts = [...group.children]
                .map((child) => child.getBoundingClientRect())
                .filter((box) => box.height > 0);
            return parts
                .slice(1)
                .map((box, i) => box.top - (parts[i]?.bottom ?? box.top));
        }),
    );
    return groups.slice(1).flatMap((group, i) => {
        const gap =
            group.getBoundingClientRect().top -
            (groups[i]?.getBoundingClientRect().bottom ?? 0);
        return gap < 2 * inner || gap < 12
            ? [`${gap}px between groups, ${inner}px inside one`]
            : [];
    });
}

/** Hints that sit nearer the next field than the field they explain. */
export function strayHints(): string[] {
    return [...document.querySelectorAll<HTMLElement>("main .field-hint")]
        .filter((hint) => hint.getBoundingClientRect().height > 0)
        .flatMap((hint) => {
            // A radio's hint explains its whole row; another field's, its label.
            const fieldOf = (owner: Element | null) =>
                owner?.closest(".choice-row") ??
                owner?.closest("label") ??
                owner;
            const field = fieldOf(
                document.querySelector(`[aria-describedby~="${hint.id}"]`),
            );
            const next =
                hint.nextElementSibling ??
                hint.parentElement?.nextElementSibling;
            const isShown = (el: Element | null | undefined): el is Element =>
                Boolean(el) && (el?.getBoundingClientRect().height ?? 0) > 0;
            if (!field || !isShown(next)) {
                return [];
            }
            const above =
                hint.getBoundingClientRect().top -
                field.getBoundingClientRect().bottom;
            const below =
                next.getBoundingClientRect().top -
                hint.getBoundingClientRect().bottom;
            return below <= above
                ? [
                      `"${hint.textContent}" is ${above}px from its field, ${below}px from the next`,
                  ]
                : [];
        });
}

/** Children of each `row` whose vertical middles differ, so they don't read as one line. */
export function unevenMiddles(row: string): string[] {
    return [...document.querySelectorAll(row)].flatMap((el) => {
        const middles = [...el.children]
            .map((child) => child.getBoundingClientRect())
            .filter((box) => box.height > 0)
            .map((box) => Math.round(box.top + box.height / 2));
        return Math.max(...middles) - Math.min(...middles) > 2
            ? [`${el.className}: middles ${middles.join(", ")}`]
            : [];
    });
}

/** Elements of `selector` whose widths differ. */
export function unequalWidths(selector: string): string[] {
    const widths = [...document.querySelectorAll(selector)]
        .map((el) => Math.round(el.getBoundingClientRect().width))
        .filter((width) => width > 0);
    return Math.max(...widths) - Math.min(...widths) > 1
        ? [`widths ${widths.join(", ")}`]
        : [];
}

/** Buttons stretched across most of the page that aren't list rows or cards. */
export function stretchedButtons(): string[] {
    const width =
        document
            .querySelector("main h1")
            ?.parentElement?.getBoundingClientRect().width ?? 0;
    return [...document.querySelectorAll<HTMLElement>("main .btn")]
        .filter(
            (el) =>
                !el.matches(".list-row, .group-toggle") &&
                !el.closest(".habit-card, .chain-steps, .timer-bar, .list-row"),
        )
        .filter((el) => el.getBoundingClientRect().width > width * 0.6)
        .map(
            (el) =>
                `"${el.textContent.trim()}" is ${Math.round(el.getBoundingClientRect().width)}px of ${Math.round(width)}px`,
        );
}

/** Buttons whose words are `text`, not lined up with their heading's left edge. */
export function offHeadingByText(
    text: string,
    headingSelector = "main h1",
): string[] {
    const heading = document.querySelector(headingSelector);
    const headingRange = document.createRange();
    if (heading) {
        headingRange.selectNodeContents(heading);
    }
    const left = headingRange.getBoundingClientRect().left;
    return [...document.querySelectorAll<HTMLElement>("main button")]
        .filter((el) => el.textContent.trim() === text)
        .flatMap((el) => {
            const range = document.createRange();
            range.selectNodeContents(el);
            const at = range.getBoundingClientRect().left;
            return Math.abs(at - left) > 2
                ? [
                      `"${text}" words start at ${Math.round(at)}, heading at ${Math.round(left)}`,
                  ]
                : [];
        });
}

/** Navigation tabs shorter than `minimum` px, too small to press. */
export function shortTabs(minimum: number): string[] {
    return [...document.querySelectorAll<HTMLElement>("nav a")]
        .filter((el) => el.getBoundingClientRect().width > 0)
        .filter((el) => el.getBoundingClientRect().height < minimum)
        .map(
            (el) =>
                `"${el.textContent.trim()}" is ${Math.round(el.getBoundingClientRect().height)}px tall`,
        );
}

/** Cards whose name starts at a different left edge from the recipe under it. */
export function nameOffRecipe(): string[] {
    return [
        ...document.querySelectorAll<HTMLElement>("main .habit-card"),
    ].flatMap((card) => {
        const name = card.querySelector("h3");
        const recipe = card.querySelector(".habit-recipe");
        if (!name || !recipe) {
            return [];
        }
        const start = (el: Element) => {
            const text = document
                .createTreeWalker(el, NodeFilter.SHOW_TEXT)
                .nextNode();
            const range = document.createRange();
            range.selectNodeContents(text ?? el);
            return Math.round(range.getBoundingClientRect().left);
        };
        return Math.abs(start(name) - start(recipe)) > 2
            ? [
                  `"${name.textContent}" starts at ${start(name)}, its recipe at ${start(recipe)}`,
              ]
            : [];
    });
}

/** Groups (`selector`) whose children don't share one width: a ragged stack. */
export function raggedStacks(selector: string): string[] {
    return [...document.querySelectorAll(selector)].flatMap((group) => {
        const widths = [...group.children].map((child) =>
            Math.round(child.getBoundingClientRect().width),
        );
        return widths.length > 1 &&
            Math.max(...widths) - Math.min(...widths) > 1
            ? [
                  `${group.getAttribute("aria-label")}: widths ${widths.join(", ")}`,
              ]
            : [];
    });
}

/** Cards whose heading sits more than `limit` px below the card's top edge. */
export function sunkenHeadings(limit: number): string[] {
    return [...document.querySelectorAll("main .habit-card")].flatMap(
        (card) => {
            const heading = card.querySelector(".habit-card-heading");
            const drop =
                (heading?.getBoundingClientRect().top ?? 0) -
                card.getBoundingClientRect().top;
            return drop > limit
                ? [
                      `"${heading?.textContent}" is ${Math.round(drop)}px from the top`,
                  ]
                : [];
        },
    );
}

/** Done marks more than `limit` px from the end of the name they belong to. */
export function strayDoneMarks(limit: number): string[] {
    return [...document.querySelectorAll("main .done-mark")].flatMap((mark) => {
        const name = mark.parentElement?.querySelector("h3");
        const text = name
            ? document.createTreeWalker(name, NodeFilter.SHOW_TEXT).nextNode()
            : null;
        if (!text) {
            return [];
        }
        const range = document.createRange();
        range.selectNodeContents(text);
        const words = range.getBoundingClientRect();
        const box = mark.getBoundingClientRect();
        const apart = box.top >= words.bottom ? 0 : box.left - words.right;
        return apart > limit
            ? [`Done is ${Math.round(apart)}px from "${name?.textContent}"`]
            : [];
    });
}
