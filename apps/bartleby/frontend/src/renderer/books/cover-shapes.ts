/** Remembers each cover image's shape, so it is drawn at its size at once. */
const MAX_SHAPES = 1000;

interface CoverShape {
    readonly height: number;
    readonly width: number;
}

const SHAPES = new Map<string, CoverShape>();

function rememberShape(src: string, shape: CoverShape): void {
    SHAPES.delete(src);
    SHAPES.set(src, shape);
    const [OLDEST] = SHAPES.keys();
    if (SHAPES.size > MAX_SHAPES && OLDEST !== undefined) {
        SHAPES.delete(OLDEST);
    }
}

function applyShape(cover: HTMLElement, { height, width }: CoverShape): void {
    cover.style.setProperty("--cover-ratio", String(width / height));
    cover.style.setProperty("--cover-natural-width", `${width}px`);
}

/** Gives the cover its loaded image's shape, so nothing is cropped or stretched. */
export function takeImageShape(
    cover: HTMLElement,
    image: HTMLImageElement,
): void {
    const { naturalHeight: height, naturalWidth: width } = image;
    if (width > 0 && height > 0) {
        rememberShape(image.src, { height, width });
        applyShape(cover, { height, width });
    }
}

/** Gives the cover its image's shape before it loads, if it loaded before. */
export function reserveImageShape(
    cover: HTMLElement,
    image: HTMLImageElement,
): boolean {
    const SHAPE = SHAPES.get(image.src);
    if (SHAPE === undefined) {
        return false;
    }
    applyShape(cover, SHAPE);
    return true;
}
