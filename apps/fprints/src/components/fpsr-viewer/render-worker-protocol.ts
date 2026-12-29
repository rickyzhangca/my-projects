import type {
  AssetEvent,
  BlueprintDocument,
  RenderOptions,
  RenderProfile,
  RenderProgressEvent,
  TileFrame,
} from "@rickyzhangca/fpsr";

export type WorkerRenderOptions = Omit<
  RenderOptions,
  "canvas" | "signal" | "onProgress"
>;

export interface PreviewRenderProgress {
  value: number;
  label: string;
  /** Final render wall time; present only after the render completes. */
  durationMs?: number;
}

export const toPreviewRenderProgress = (
  event: RenderProgressEvent
): PreviewRenderProgress => {
  switch (event.stage) {
    case "planning": {
      return { value: 12, label: "Planning" };
    }
    case "loading-assets": {
      const ratio = event.total === 0 ? 1 : event.completed / event.total;
      return {
        value: 15 + Math.round(65 * ratio),
        label:
          event.total === 0
            ? "Assets ready"
            : `Loading assets ${event.completed}/${event.total}`,
      };
    }
    case "baking-icons": {
      return { value: 84, label: "Preparing icons" };
    }
    case "painting": {
      return { value: 92, label: "Painting" };
    }
    case "painting-tiles": {
      const ratio = event.total === 0 ? 1 : event.completed / event.total;
      return {
        value: 10 + Math.round(82 * ratio),
        label: `Rendering tiles ${event.completed}/${event.total}`,
      };
    }
    case "encoding": {
      return { value: 96, label: "Encoding PNG" };
    }
    case "complete": {
      return { value: 100, label: "Complete" };
    }
  }
};

export type RenderWorkerRequest =
  | {
      type: "attach";
      surfaceId: string;
      canvas: OffscreenCanvas;
    }
  | {
      type: "render";
      requestId: number;
      surfaceId: string;
      doc: BlueprintDocument;
      options: WorkerRenderOptions;
    }
  | {
      type: "cancel";
      requestId: number;
      surfaceId: string;
    }
  | {
      type: "clear";
      surfaceId: string;
    };

export type RenderWorkerResponse =
  | {
      type: "ready";
    }
  | {
      type: "progress";
      requestId: number;
      surfaceId?: string;
      progress: PreviewRenderProgress;
    }
  | {
      type: "rendered";
      requestId: number;
      surfaceId: string;
      width: number;
      height: number;
      tileFrame: TileFrame;
      profile?: RenderProfile;
      assetDetails: AssetEvent[];
      sessionBytes: number;
      wallMs: number;
    }
  | {
      type: "error";
      requestId: number;
      name: string;
      message: string;
    };
