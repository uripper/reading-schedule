/**
 * How things look, run inside the page by `inPage`: colors, borders, shapes, and type. Each function
 * stands alone, since only its own source reaches the browser. Each returns what is wrong, or a number.
 */
/** Color choices whose square doesn't show the color they name. */
export function wrongSwatches(): string[] {
    const probe = document.createElement("span");
    document.body.append(probe);
    const out = [
        ...document.querySelectorAll<HTMLInputElement>('input[name="color"]'),
    ].flatMap((input) => {
        probe.style.color = input.value;
        const want = getComputedStyle(probe).color;
        const shown = getComputedStyle(input).backgroundColor;
        return shown === want ? [] : [`${input.value} shows ${shown}`];
    });
    probe.remove();
    return out;
}

/** Whether two elements' backgrounds match: a key's swatch and the chart square it explains. */
export function differentBackgrounds(first: string, second: string): string[] {
    const a = document.querySelector(first);
    const b = document.querySelector(second);
    if (!a || !b) {
        return [`missing ${a ? second : first}`];
    }
    const left = getComputedStyle(a);
    const right = getComputedStyle(b);
    return left.backgroundColor === right.backgroundColor
        ? []
        : [
              `${first} ${left.backgroundColor} vs ${second} ${right.backgroundColor}`,
          ];
}

/** Buttons of `selector` that look the same as an ordinary button: a delete must look different. */
export function plainLooking(selector: string): string[] {
    const plain = document.createElement("button");
    plain.className = "btn";
    document.querySelector("main")?.append(plain);
    const look = (el: Element) => {
        const style = getComputedStyle(el);
        return `${style.color} ${style.backgroundColor} ${style.borderColor}`;
    };
    const ordinary = look(plain);
    const out = [...document.querySelectorAll(selector)]
        .filter((el) => look(el) === ordinary)
        .map((el) => `"${el.textContent}" looks like any button`);
    plain.remove();
    return out;
}

/** Radio buttons drawn square, so they read as checkboxes. */
export function squareRadios(): string[] {
    return [
        ...document.querySelectorAll<HTMLInputElement>(
            'main input[type="radio"]:not([name="color"])',
        ),
    ]
        .filter(
            (el) =>
                Number.parseFloat(getComputedStyle(el).borderTopLeftRadius) <
                el.getBoundingClientRect().width / 3,
        )
        .map((el) => `${el.name}=${el.value} is square`);
}

/** Quiet (text-only) buttons that draw a border. */
export function borderedQuietButtons(): string[] {
    return [...document.querySelectorAll<HTMLElement>("main .btn-quiet")]
        .filter((el) => el.getBoundingClientRect().width > 0)
        .filter((el) => {
            const style = getComputedStyle(el);
            return (
                Number.parseFloat(style.borderTopWidth) > 0 &&
                !/rgba\(.*, 0\)|transparent/u.test(style.borderTopColor)
            );
        })
        .map((el) => `"${el.textContent.trim()}" has a border`);
}

/** Cards whose name is set smaller than other text inside them. */
export function smallNames(): string[] {
    return [
        ...document.querySelectorAll<HTMLElement>("main .habit-card"),
    ].flatMap((card) => {
        const name = card.querySelector("h3");
        if (!name) {
            return ["card without a name heading"];
        }
        const size = Number.parseFloat(
            getComputedStyle(name.querySelector("*") ?? name).fontSize,
        );
        const bigger = [...card.querySelectorAll<HTMLElement>("*")]
            .filter(
                (el) =>
                    !name.contains(el) &&
                    el.childElementCount === 0 &&
                    el.textContent.trim(),
            )
            .filter(
                (el) => Number.parseFloat(getComputedStyle(el).fontSize) > size,
            );
        return bigger.length
            ? [
                  `"${name.textContent}" ${size}px under "${bigger[0]?.textContent}"`,
              ]
            : [];
    });
}

/** Navigation tabs drawn as underlined links in running text. */
export function underlinedTabs(): string[] {
    return [
        ...document.querySelectorAll<HTMLElement>("nav a, header .tab-link"),
    ]
        .filter((el) => el.getBoundingClientRect().width > 0)
        .filter((el) =>
            getComputedStyle(el).textDecorationLine.includes("underline"),
        )
        .map((el) => `"${el.textContent.trim()}" is underlined`);
}

/** Finished cards whose background hue drifts more than 25° from the habit's own color. */
export function muddyCards(): string[] {
    // A canvas pixel turns any CSS color (oklab, color-mix) into plain sRGB.
    const context = document
        .createElement("canvas")
        .getContext("2d", { willReadFrequently: true });
    const hueOf = (color: string) => {
        if (!context) {
            return 0;
        }
        context.clearRect(0, 0, 1, 1);
        context.fillStyle = color;
        context.fillRect(0, 0, 1, 1);
        const [r, g, b] = [...context.getImageData(0, 0, 1, 1).data].map(
            (n) => n / 255,
        ) as [number, number, number];
        const max = Math.max(r, g, b);
        const span = max - Math.min(r, g, b);
        if (span === 0) {
            return 0;
        }
        const sector = () => {
            if (max === r) {
                return ((g - b) / span) % 6;
            }
            return max === g ? (b - r) / span + 2 : (r - g) / span + 4;
        };
        return (sector() * 60 + 360) % 360;
    };
    return [
        ...document.querySelectorAll<HTMLElement>(
            "main .habit-card.is-finished",
        ),
    ].flatMap((card) => {
        const own = card.style.getPropertyValue("--habit-color");
        if (!own) {
            return [];
        }
        const want = hueOf(own);
        const shown = hueOf(getComputedStyle(card).backgroundColor);
        const drift = Math.min(
            Math.abs(want - shown),
            360 - Math.abs(want - shown),
        );
        return drift > 25
            ? [
                  `${card.querySelector("h3")?.textContent}: ${Math.round(drift)}° off ${own}`,
              ]
            : [];
    });
}

/** The contrast ratio between two elements' backgrounds. */
export function backgroundContrast(first: string, second: string): number {
    const luminance = (el: Element | null) => {
        const [r, g, b] = (
            getComputedStyle(el ?? document.body).backgroundColor.match(
                /[\d.]+/gu,
            ) ?? []
        )
            .slice(0, 3)
            .map((n) => {
                const c = Number(n) / 255;
                return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
            }) as [number, number, number];
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const [a, b] = [
        luminance(document.querySelector(first)),
        luminance(document.querySelector(second)),
    ];
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/** Key swatches pressed against their words. */
export function crampedKeys(): string[] {
    return [...document.querySelectorAll<HTMLElement>(".key-swatch")].flatMap(
        (swatch) => {
            const words = swatch.nextSibling;
            if (!words) {
                return [];
            }
            const range = document.createRange();
            range.selectNodeContents(words);
            const gap =
                range.getBoundingClientRect().left -
                swatch.getBoundingClientRect().right;
            return gap < 4
                ? [
                      `"${words.textContent?.trim()}" is ${Math.round(gap)}px from its swatch`,
                  ]
                : [];
        },
    );
}

/** Text inside `selector` with any line starting well in from its box's left edge: centered where it should read from the left. */
export function centeredText(selector: string): string[] {
    return [...document.querySelectorAll<HTMLElement>(selector)]
        .filter((el) => el.getBoundingClientRect().width > 0)
        .flatMap((el) => {
            const range = document.createRange();
            range.selectNodeContents(el);
            // Every line, not their union: a centered block's widest line would hide the others' indent.
            const lefts = [...range.getClientRects()].map((line) => line.left);
            const indent = Math.max(...lefts) - el.getBoundingClientRect().left;
            return indent > 24
                ? [
                      `"${el.textContent.trim().slice(0, 30)}" starts ${Math.round(indent)}px in`,
                  ]
                : [];
        });
}

/** Elements of `selector` whose text runs to more than `lines` lines. */
export function tallText(selector: string, lines: number): string[] {
    return [...document.querySelectorAll<HTMLElement>(selector)]
        .filter((el) => el.getBoundingClientRect().width > 0)
        .flatMap((el) => {
            const range = document.createRange();
            range.selectNodeContents(el);
            const count = new Set(
                [...range.getClientRects()].map((box) => Math.round(box.top)),
            ).size;
            return count > lines
                ? [
                      `"${el.textContent.trim().slice(0, 30)}" runs ${count} lines`,
                  ]
                : [];
        });
}

/** Fields whose example text is wider than the room inside them, so it's cut off. */
export function cutPlaceholders(): string[] {
    const context = document.createElement("canvas").getContext("2d");
    return [
        ...document.querySelectorAll<HTMLInputElement>(
            "main input[placeholder]",
        ),
    ]
        .filter(
            (input) =>
                input.getBoundingClientRect().width > 0 && input.placeholder,
        )
        .flatMap((input) => {
            const style = getComputedStyle(input);
            if (!context) {
                return [];
            }
            context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
            const needed = context.measureText(input.placeholder).width;
            const room =
                input.clientWidth -
                Number.parseFloat(style.paddingLeft) -
                Number.parseFloat(style.paddingRight);
            return needed > room + 1
                ? [
                      `"${input.placeholder}" needs ${Math.round(needed)}px in ${Math.round(room)}px`,
                  ]
                : [];
        });
}

/** Ladders with more than one level drawn in the full accent fill, so nothing stands out. */
export function loudLadders(): string[] {
    const accent = getComputedStyle(document.documentElement)
        .getPropertyValue("--app-accent")
        .trim();
    const probe = document.createElement("span");
    probe.style.backgroundColor = accent;
    document.body.append(probe);
    const fill = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return [...document.querySelectorAll(".level-ladder")].flatMap((ladder) => {
        const loud = [...ladder.querySelectorAll("button")].filter(
            (button) => getComputedStyle(button).backgroundColor === fill,
        );
        return loud.length > 1
            ? [
                  `${loud.length} filled levels in ${ladder.getAttribute("aria-label")}`,
              ]
            : [];
    });
}
