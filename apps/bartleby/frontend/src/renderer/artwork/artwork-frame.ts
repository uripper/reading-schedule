/** Decides how many pixels an artwork is drawn with. */
import type { PixelFrame } from "./artwork-layer.ts";

const RENDER_SCALE = 2;
const MAX_RENDER_SCALE = 3;
/** Supersampling stops here, where more pixels cost frames and show no detail. */
const SUPERSAMPLED_PIXELS = 2_400_000;
/** A stage with more CSS pixels than this is drawn softer than its screen. */
const MAX_PIXELS = 3_700_000;

/** Returns null for a canvas that is not laid out. */
export function artworkPixelFrame(
    canvas: HTMLCanvasElement,
): PixelFrame | null {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!(width > 0 && height > 0)) {
        return null;
    }
    const wanted = Math.min(
        MAX_RENDER_SCALE,
        Math.max(RENDER_SCALE, globalThis.devicePixelRatio),
    );
    const area = width * height;
    const sharp = Math.min(1, Math.sqrt(MAX_PIXELS / area));
    const supersampled = Math.sqrt(SUPERSAMPLED_PIXELS / area);
    const scale = Math.min(wanted, Math.max(sharp, supersampled));
    return {
        height: Math.round(height * scale),
        scale,
        width: Math.round(width * scale),
    };
}
