import type { PixelFrame } from "./artwork-layer.ts";
import type { ArtworkIdentity } from "./artwork-seed.ts";
/** Defines what the page and the artwork worker tell each other. */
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
    | {
          readonly type: "thumbnail";
          readonly id: number;
          readonly drawing: ThumbnailDrawing;
      };

export type ArtworkResponse =
    | { readonly type: "ready" }
    | {
          readonly type: "thumbnail";
          readonly id: number;
          readonly bitmap: ImageBitmap;
      };
