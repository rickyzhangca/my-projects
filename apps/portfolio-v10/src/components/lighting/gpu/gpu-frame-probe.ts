type GpuFrameListener = (canvas: HTMLCanvasElement) => void;

const listeners = new Set<GpuFrameListener>();
let restore: (() => void) | null = null;

const notify = (canvas: unknown) => {
  if (!(canvas instanceof HTMLCanvasElement)) {
    return;
  }
  for (const listener of listeners) {
    listener(canvas);
  }
};

/**
 * Wraps the calls every GPU surface makes to draw a frame: a WebGPU canvas
 * asks its context for this frame's texture (`getCurrentTexture`), and the
 * WebGL2 swag bag issues its draws. Wrapped only while someone watches, and
 * put back after, so the desk pays nothing for it otherwise.
 */
const install = () => {
  const undo: (() => void)[] = [];
  const gpuContext = (
    globalThis as { GPUCanvasContext?: { prototype: GPUCanvasContext } }
  ).GPUCanvasContext;
  if (gpuContext) {
    const proto = gpuContext.prototype;
    const original = proto.getCurrentTexture;
    proto.getCurrentTexture = function getCurrentTexture(
      this: GPUCanvasContext
    ) {
      notify(this.canvas);
      return original.call(this);
    };
    undo.push(() => {
      proto.getCurrentTexture = original;
    });
  }
  if (typeof WebGL2RenderingContext !== "undefined") {
    const proto = WebGL2RenderingContext.prototype;
    const originalArrays = proto.drawArrays;
    const originalElements = proto.drawElements;
    proto.drawArrays = function drawArrays(
      this: WebGL2RenderingContext,
      ...args: Parameters<WebGL2RenderingContext["drawArrays"]>
    ) {
      notify(this.canvas);
      originalArrays.apply(this, args);
    };
    proto.drawElements = function drawElements(
      this: WebGL2RenderingContext,
      ...args: Parameters<WebGL2RenderingContext["drawElements"]>
    ) {
      notify(this.canvas);
      originalElements.apply(this, args);
    };
    undo.push(() => {
      proto.drawArrays = originalArrays;
      proto.drawElements = originalElements;
    });
  }
  return () => {
    for (const step of undo) {
      step();
    }
  };
};

/** Calls `listener` with each canvas as it draws a frame, until unsubscribed. */
export const watchGpuFrames = (listener: GpuFrameListener) => {
  listeners.add(listener);
  restore ??= install();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      restore?.();
      restore = null;
    }
  };
};
