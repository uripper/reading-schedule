/** Creates the canvases artwork is drawn on, in a page or in a worker. */

export type ArtworkCanvas = HTMLCanvasElement | OffscreenCanvas;
export type ArtworkContext =
    | CanvasRenderingContext2D
    | OffscreenCanvasRenderingContext2D;

/** A canvas's pixel size and its pixels per CSS pixel. */
export interface PixelFrame {
    readonly width: number;
    readonly height: number;
    readonly scale: number;
}

function createCanvas(): ArtworkCanvas {
    if (typeof document === "undefined") {
        return new OffscreenCanvas(0, 0);
    }
    return document.createElement("canvas");
}

/** Creates an offscreen canvas, or null where the host cannot draw. */
export function createLayer(frame: PixelFrame): ArtworkContext | null {
    const canvas = createCanvas();
    canvas.width = frame.width;
    canvas.height = frame.height;
    const context = canvas.getContext("2d") as ArtworkContext | null;
    context?.scale(frame.scale, frame.scale);
    return context;
}

/** Gives back a layer's pixels without waiting for garbage collection. */
export function discardLayer(canvas: ArtworkCanvas): void {
    const layer = canvas;
    layer.width = 0;
    layer.height = 0;
}

export function copyOf(canvas: ArtworkCanvas): ArtworkCanvas | null {
    const { height, width } = canvas;
    if (width === 0 || height === 0) {
        return null;
    }
    const copy = createLayer({ height, scale: 1, width });
    copy?.drawImage(canvas, 0, 0);
    return copy?.canvas ?? null;
}
