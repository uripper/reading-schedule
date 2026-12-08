import type { PixelFrame } from "./artwork-layer.ts";
/** Defines what the page and the artwork worker tell each other. */
import type { ArtworkPalette } from "./artwork-palettes.ts";
import type { ArtworkIdentity } from "./artwork-seed.ts";
import type { Drawing, ThumbnailDrawing } from "./artwork-studio.ts";

export type ArtworkRequest =
    | {
          readonly type: "open";
          readonly stage: number;
          readonly canvas: OffscreenCanvas;
      }
    | { readonly type: "close"; readonly stage: number }
    | {
          readonly type: "draw";
          readonly stage: number;
          readonly drawing: Drawing;
      }
    | {
          readonly type: "prewarm";
          readonly identities: readonly ArtworkIdentity[];
          readonly frame: PixelFrame;
      }
    | { readonly type: "cover"; readonly id: number; readonly url: string }
    | {
          readonly type: "thumbnail";
          readonly id: number;
          readonly drawing: ThumbnailDrawing;
      };

/** What a cover's pixels say of its colors. */
export interface CoverReading {
    readonly palette: ArtworkPalette | null;
}

export type ArtworkResponse =
    | { readonly type: "ready" }
    | {
          readonly type: "cover";
          readonly id: number;
          /** Null if the image could not be read here. */
          readonly reading: CoverReading | null;
      }
    | {
          readonly type: "thumbnail";
          readonly id: number;
          readonly bitmap: ImageBitmap;
      };
