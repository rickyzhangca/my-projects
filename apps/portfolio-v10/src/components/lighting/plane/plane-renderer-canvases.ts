import { configureCanvas, type Gpu } from "../gpu/gpu";
import type { BodyTargets } from "./plane-renderer-body";
import type { PlaneRegion } from "./plane-renderer-bounds";
import { CLEAR, type PlanePassOptions } from "./plane-renderer-passes";
import type { PlaneRenderFrame, PlaneView } from "./plane-renderer-types";

const fitCanvas = (
  canvas: HTMLCanvasElement,
  { pixelHeight, pixelWidth }: PlaneView
) => {
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }
};

interface CanvasContent {
  body?: { region: PlaneRegion; targets: BodyTargets } | null;
  hasShadow: boolean;
}

/** Clears a canvas and lays the shadow and the paper on it, as asked. */
const drawCanvas = (
  { bodyPipeline, shadowPipeline, shadowReadBindGroup }: PlanePassOptions,
  encoder: GPUCommandEncoder,
  uniforms: GPUBindGroup,
  texture: GPUTexture,
  { pixelHeight, pixelWidth }: PlaneView,
  { body, hasShadow }: CanvasContent
) => {
  const pass = encoder.beginRenderPass({
    colorAttachments: [
      {
        clearValue: CLEAR,
        loadOp: "clear",
        storeOp: "store",
        view: texture.createView(),
      },
    ],
  });
  pass.setViewport(0, 0, pixelWidth, pixelHeight, 0, 1);
  pass.setBindGroup(0, uniforms);
  if (hasShadow) {
    pass.setPipeline(shadowPipeline);
    pass.setBindGroup(1, shadowReadBindGroup);
    pass.draw(4);
  }
  if (body) {
    const { region, targets } = body;
    pass.setPipeline(bodyPipeline);
    pass.setBindGroup(1, targets.bindGroup);
    pass.setScissorRect(region.x, region.y, region.width, region.height);
    pass.draw(4);
  }
  pass.end();
};

/** The canvas the paper is on, and the shadow's own if it has one. */
export const createPlaneCanvases = (
  gpu: Gpu,
  canvas: HTMLCanvasElement,
  shadowCanvas: HTMLCanvasElement | undefined
) => {
  const context = configureCanvas(canvas, gpu);
  const shadowContext = shadowCanvas
    ? configureCanvas(shadowCanvas, gpu)
    : null;
  return {
    destroy: () => {
      context.unconfigure();
      shadowContext?.unconfigure();
    },
    draw: (
      options: PlanePassOptions,
      encoder: GPUCommandEncoder,
      uniforms: GPUBindGroup,
      frame: PlaneRenderFrame,
      { body, hasShadow }: CanvasContent
    ) => {
      if (shadowContext) {
        const texture = shadowContext.getCurrentTexture();
        drawCanvas(options, encoder, uniforms, texture, frame, { hasShadow });
      }
      const texture = frame.target ?? context.getCurrentTexture();
      drawCanvas(options, encoder, uniforms, texture, frame.body ?? frame, {
        body,
        hasShadow: hasShadow && !shadowContext,
      });
    },
    /** Sizes the canvases for a frame; returns what the paper's one shows. */
    fit: (frame: PlaneRenderFrame): PlaneView => {
      const view = frame.body ?? frame;
      if (frame.target) {
        return view;
      }
      fitCanvas(canvas, view);
      if (shadowCanvas) {
        fitCanvas(shadowCanvas, frame);
      }
      return view;
    },
  };
};
