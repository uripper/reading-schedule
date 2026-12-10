/** Converts OKLCH palette bands to gamut-mapped sRGB hex colors. */
const HUE_DEGREES = 360;
const TWO_PI = Math.PI * 2;
const RGB_CHANNEL = 255;
const GAMUT_STEPS = 18;

function gamma(channel: number): number {
    return channel <= 0.0031308
        ? 12.92 * channel
        : 1.055 * channel ** (1 / 2.4) - 0.055;
}

function rgb(
    lightness: number,
    chroma: number,
    hue: number,
): readonly number[] {
    const angle = (hue * TWO_PI) / HUE_DEGREES;
    const a = chroma * Math.cos(angle);
    const b = chroma * Math.sin(angle);
    const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return [
        4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
        -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
        -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ];
}

export function hex(lightness: number, chroma: number, hue: number): string {
    let low = 0;
    let high = chroma;
    for (let step = 0; step < GAMUT_STEPS; step += 1) {
        const mid = (low + high) / 2;
        const channels = rgb(lightness, mid, hue);
        if (channels.every((channel) => channel >= 0 && channel <= 1)) {
            low = mid;
        } else {
            high = mid;
        }
    }
    return `#${rgb(lightness, low, hue)
        .map((channel) =>
            Math.round(Math.max(0, Math.min(1, gamma(channel))) * RGB_CHANNEL)
                .toString(16)
                .padStart(2, "0"),
        )
        .join("")}`;
}
