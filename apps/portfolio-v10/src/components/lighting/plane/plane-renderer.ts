import type { PaperPlaneVariant } from "@/lib/origami/origami-plane";

import { UNIFORM_USAGE } from "../gpu/gpu";
import { getFrameEncoder } from "../gpu/gpu-frame";
import {
  createPlaneBindGroupFactory,
  createShadowAtlas,
} from "./plane-renderer-bindings";
import { createPlaneBody } from "./plane-renderer-body";
import { measurePlane } from "./plane-renderer-bounds";
import { createPlaneCanvases } from "./plane-renderer-canvases";
import { createFoldMap } from "./plane-renderer-folds";
import { drawPlaneMesh, drawPlaneShadow } from "./plane-renderer-passes";
import { getSharedResources, loadPlaneBake } from "./plane-renderer-resources";
import type { PaperPlaneSurface } from "./plane-renderer-types";
import {
  createMeshUpdater,
  MAX_VERTICES,
  PLANE_FLOATS,
  packPlaneFrame,
  VERTEX_FLOATS,
} from "./plane-renderer-uniforms";

export { ARROWHEAD_INK_ANCHOR } from "./plane-renderer-sheet";
export type {
  PaperPlaneSurface,
  PlaneRenderFrame,
} from "./plane-renderer-types";

/** GPUBufferUsage.VERTEX (0x20) + COPY_DST (0x08). */
const VERTEX_BUFFER_USAGE = 0x28;

/**
 * Attaches a 4x MSAA depth-tested 3D WebGPU paper airplane renderer with an
 * exact 16-sample area-light 3D mesh shadow atlas to any canvas. The desk
 * gives the shadow a coarser canvas of its own: it spreads far past the paper
 * and has no detail to lose, while the paper is as sharp as the zoom asks.
 */
export const attachPaperPlane = async (
  canvas: HTMLCanvasElement,
  initialVariant: PaperPlaneVariant,
  signal: AbortSignal,
  shadowCanvas?: HTMLCanvasElement
): Promise<PaperPlaneSurface> => {
  const [shared, initialBake] = await Promise.all([
    getSharedResources(),
    loadPlaneBake(initialVariant),
  ]);
  const {
    gpu,
    value: {
      bodyPipeline,
      foldLayout,
      foldPipelines,
      group0Layout,
      group1Layout,
      meshPipeline,
      sampler,
      shadowAtlasPipeline,
      shadowFilterPipelines,
      shadowPipeline,
      sheetTexture,
    },
  } = shared;
  signal.throwIfAborted();

  const vertexScratch = new Float32Array(MAX_VERTICES * VERTEX_FLOATS);
  const vertexBuffer = gpu.device.createBuffer({
    size: vertexScratch.byteLength,
    usage: VERTEX_BUFFER_USAGE,
  });

  const uniformBuffer = gpu.device.createBuffer({
    size: PLANE_FLOATS * 4,
    usage: UNIFORM_USAGE,
  });

  const {
    filteredShadowTextures,
    filteredShadowViews,
    shadowAtlasTexture,
    shadowAtlasView,
    shadowDepthTexture,
    shadowDepthView,
    shadowReadBindGroup,
    shadowReadBindGroups,
  } = createShadowAtlas(gpu.device, group1Layout);
  const passOptions = {
    bodyPipeline,
    filteredShadowViews,
    meshPipeline,
    shadowAtlasPipeline,
    shadowAtlasView,
    shadowDepthView,
    shadowFilterPipelines,
    shadowPipeline,
    shadowReadBindGroup,
    shadowReadBindGroups,
    vertexBuffer,
  };

  const makeBindGroup = createPlaneBindGroupFactory(
    gpu.device,
    group0Layout,
    uniformBuffer,
    sheetTexture,
    sampler
  );
  const bindGroups = new Map([
    [initialVariant, makeBindGroup(initialBake.value)],
  ]);

  const canvases = createPlaneCanvases(gpu, canvas, shadowCanvas);
  const data = new Float32Array(PLANE_FLOATS);

  const updateMesh = createMeshUpdater(gpu.device, vertexBuffer, vertexScratch);

  const body = createPlaneBody(gpu, group1Layout);
  const folds = createFoldMap(gpu.device, foldLayout);

  return {
    destroy: () => {
      canvases.destroy();
      body.destroy();
      folds.destroy();
      shadowAtlasTexture.destroy();
      for (const texture of filteredShadowTextures) {
        texture.destroy();
      }
      shadowDepthTexture.destroy();
      vertexBuffer.destroy();
      uniformBuffer.destroy();
    },
    prepareVariant: async (variant) => {
      if (!bindGroups.has(variant)) {
        const { value } = await loadPlaneBake(variant);
        signal.throwIfAborted();
        if (!bindGroups.has(variant)) {
          bindGroups.set(variant, makeBindGroup(value));
        }
      }
    },
    render: (frame) => {
      const activeBindGroup = bindGroups.get(frame.variant);
      if (!activeBindGroup) {
        return;
      }
      const view = canvases.fit(frame);
      const foldProgress = Math.min(1, Math.max(0, frame.foldProgress));
      const vertexCount = updateMesh(frame.variant, foldProgress);
      const bounds = measurePlane(
        frame,
        view,
        vertexScratch,
        vertexCount,
        VERTEX_FLOATS
      );
      const { region, targets } = body.fit(bounds, view);

      packPlaneFrame(frame, foldProgress, bounds, region, data);
      gpu.device.queue.writeBuffer(uniformBuffer, 0, data);

      const sharedEncoder = getFrameEncoder(gpu.device);
      const encoder = sharedEncoder ?? gpu.device.createCommandEncoder();
      const hasShadow = frame.shadowOpacity > 0.001;
      const hasBody = frame.bodyOpacity > 0.001;

      if (hasShadow) {
        drawPlaneShadow(passOptions, encoder, activeBindGroup, vertexCount);
      }
      if (hasBody) {
        const foldBindGroup = folds.draw(
          encoder,
          foldPipelines,
          activeBindGroup,
          vertexBuffer,
          vertexCount,
          foldProgress
        );
        drawPlaneMesh(
          passOptions,
          encoder,
          activeBindGroup,
          foldBindGroup,
          vertexCount,
          targets
        );
      }
      canvases.draw(passOptions, encoder, activeBindGroup, frame, {
        body: hasBody ? { region, targets } : null,
        hasShadow,
      });
      if (!sharedEncoder) {
        gpu.device.queue.submit([encoder.finish()]);
      }
    },
  };
};
