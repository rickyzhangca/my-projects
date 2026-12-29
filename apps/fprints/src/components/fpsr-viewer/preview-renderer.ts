import type {
  AssetEvent,
  BlueprintDocument,
  RenderOptions,
  RenderProfile,
  TileFrame,
} from "@rickyzhangca/fpsr";

import type {
  PreviewRenderProgress,
  RenderWorkerRequest,
  RenderWorkerResponse,
} from "./render-worker-protocol";

export interface PreviewRenderResult {
  width: number;
  height: number;
  tileFrame: TileFrame;
  profile?: RenderProfile;
  assetDetails: AssetEvent[];
  sessionBytes: number;
  wallMs: number;
}

export type PreviewRenderOptions = Omit<
  RenderOptions,
  "canvas" | "onProgress"
> & {
  onProgress?: (progress: PreviewRenderProgress) => void;
};

interface PendingRender {
  kind: "render";
  surfaceId: string;
  resolve(result: PreviewRenderResult): void;
  reject(error: Error): void;
  cleanup(): void;
  onProgress?: (progress: PreviewRenderProgress) => void;
}

type PendingRequest = PendingRender;

const abortError = (): DOMException =>
  new DOMException("The render was aborted", "AbortError");

export class PreviewRenderWorkerClient {
  private readonly surfaces = new WeakMap<HTMLCanvasElement, string>();
  private readonly pending = new Map<number, PendingRequest>();
  private readonly readyPromise: Promise<void>;
  private resolveReady!: () => void;
  private rejectReady!: (error: Error) => void;
  private failure?: Error;
  private nextRequestId = 1;
  private nextSurfaceId = 1;

  private readonly worker: Worker;

  constructor(worker: Worker) {
    this.worker = worker;
    this.readyPromise = new Promise<void>((resolve, reject) => {
      this.resolveReady = resolve;
      this.rejectReady = reject;
    });
    void this.readyPromise.catch(() => {});
    worker.addEventListener(
      "message",
      (event: MessageEvent<RenderWorkerResponse>) => {
        this.handleMessage(event.data);
      }
    );
    worker.addEventListener("error", (event) => {
      this.fail(new Error(event.message || "Render worker failed"));
    });
  }

  async render(
    canvas: HTMLCanvasElement,
    doc: BlueprintDocument,
    options: PreviewRenderOptions
  ): Promise<PreviewRenderResult> {
    options.onProgress?.({ value: 2, label: "Starting worker" });
    await this.waitUntilReady(options.signal);
    let surfaceId = this.surfaces.get(canvas);
    if (!surfaceId) {
      surfaceId = `preview-${this.nextSurfaceId++}`;
      const offscreen = canvas.transferControlToOffscreen();
      this.surfaces.set(canvas, surfaceId);
      const attach: RenderWorkerRequest = {
        type: "attach",
        surfaceId,
        canvas: offscreen,
      };
      this.worker.postMessage(attach, [offscreen]);
    }
    const requestId = this.nextRequestId++;
    const { signal } = options;
    return await new Promise<PreviewRenderResult>((resolve, reject) => {
      if (signal?.aborted) {
        reject(abortError());
        return;
      }
      const onAbort = () => {
        this.pending.delete(requestId);
        const cancel: RenderWorkerRequest = {
          type: "cancel",
          requestId,
          surfaceId,
        };
        this.worker.postMessage(cancel);
        reject(abortError());
      };
      signal?.addEventListener("abort", onAbort, { once: true });
      this.pending.set(requestId, {
        kind: "render",
        surfaceId,
        resolve,
        reject,
        cleanup: () => signal?.removeEventListener("abort", onAbort),
        onProgress: options.onProgress,
      });
      const {
        signal: _signal,
        onProgress: _onProgress,
        ...workerOptions
      } = options;
      const request: RenderWorkerRequest = {
        type: "render",
        requestId,
        surfaceId,
        doc,
        options: workerOptions,
      };
      this.worker.postMessage(request);
    });
  }

  clear(canvas: HTMLCanvasElement): boolean {
    const surfaceId = this.surfaces.get(canvas);
    if (!surfaceId) {
      return false;
    }
    const request: RenderWorkerRequest = { type: "clear", surfaceId };
    this.worker.postMessage(request);
    return true;
  }

  private handleMessage(response: RenderWorkerResponse): void {
    if (response.type === "ready") {
      if (!this.failure) {
        this.resolveReady();
      }
      return;
    }
    if (!("requestId" in response)) {
      return;
    }
    const pending = this.pending.get(response.requestId);
    if (!pending) {
      return;
    }
    if (response.type === "progress") {
      pending.onProgress?.(response.progress);
      return;
    }
    this.pending.delete(response.requestId);
    if (response.type === "error") {
      pending.cleanup();
      const error = new Error(response.message);
      error.name = response.name;
      pending.reject(error);
      return;
    }
    if (response.type !== "rendered") {
      return;
    }
    pending.cleanup();
    pending.resolve({
      width: response.width,
      height: response.height,
      tileFrame: response.tileFrame,
      profile: response.profile,
      assetDetails: response.assetDetails,
      sessionBytes: response.sessionBytes,
      wallMs: response.wallMs,
    });
  }

  private async waitUntilReady(signal?: AbortSignal): Promise<void> {
    if (this.failure) {
      return Promise.reject(this.failure);
    }
    if (signal?.aborted) {
      return Promise.reject(abortError());
    }
    if (!signal) {
      return this.readyPromise.then(() => {
        if (this.failure) {
          throw this.failure;
        }
      });
    }
    return new Promise<void>((resolve, reject) => {
      const onAbort = () => {
        cleanup();
        reject(abortError());
      };
      const cleanup = () => {
        signal.removeEventListener("abort", onAbort);
      };
      signal.addEventListener("abort", onAbort, { once: true });
      this.readyPromise.then(
        () => {
          cleanup();
          if (this.failure) {
            reject(this.failure);
          } else {
            resolve();
          }
        },
        (error: Error) => {
          cleanup();
          reject(error);
        }
      );
    });
  }

  private fail(error: Error): void {
    if (!this.failure) {
      this.failure = error;
    }
    this.rejectReady(this.failure);
    for (const request of this.pending.values()) {
      request.cleanup();
      request.reject(this.failure);
    }
    this.pending.clear();
  }
}

let workerClient: PreviewRenderWorkerClient | undefined;

const getWorkerClient = (): PreviewRenderWorkerClient => {
  if (!workerClient) {
    const worker = new Worker(new URL("render.worker.ts", import.meta.url), {
      type: "module",
    });
    workerClient = new PreviewRenderWorkerClient(worker);
  }
  return workerClient;
};

export const renderPreview = async (
  canvas: HTMLCanvasElement,
  doc: BlueprintDocument,
  options: PreviewRenderOptions
): Promise<PreviewRenderResult> => {
  if (
    typeof Worker === "undefined" ||
    typeof canvas.transferControlToOffscreen !== "function"
  ) {
    throw new TypeError(
      "Preview rendering requires a browser with Web Workers and OffscreenCanvas support."
    );
  }
  return await getWorkerClient().render(canvas, doc, options);
};

export const clearPreview = (canvas: HTMLCanvasElement): void => {
  if (workerClient?.clear(canvas)) {
    return;
  }
  canvas.width = 0;
  canvas.height = 0;
};
