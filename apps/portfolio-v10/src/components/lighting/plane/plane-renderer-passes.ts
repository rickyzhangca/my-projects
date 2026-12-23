import type { BodyTargets } from "./plane-renderer-body";

/** 4 x 4 area-light ray-projected shadow atlas (`768 × 576` r8unorm). */
export const SHADOW_TILE_W = 192;
export const SHADOW_TILE_H = 144;
export const SHADOW_ATLAS_W = SHADOW_TILE_W * 4;
export const SHADOW_ATLAS_H = SHADOW_TILE_H * 4;

export const CLEAR = { a: 0, b: 0, g: 0, r: 0 };

export interface PlanePassOptions {
  bodyPipeline: GPURenderPipeline;
  filteredShadowViews: GPUTextureView[];
  meshPipeline: GPURenderPipeline;
  shadowAtlasPipeline: GPURenderPipeline;
  shadowAtlasView: GPUTextureView;
  shadowDepthView: GPUTextureView;
  shadowFilterPipelines: GPURenderPipeline[];
  shadowPipeline: GPURenderPipeline;
  shadowReadBindGroup: GPUBindGroup;
  shadowReadBindGroups: GPUBindGroup[];
  vertexBuffer: GPUBuffer;
}

/** The live triangles' desk shadow, from 16 points of the lamp, then blurred. */
export const drawPlaneShadow = (
  {
    filteredShadowViews,
    shadowAtlasPipeline,
    shadowAtlasView,
    shadowDepthView,
    shadowFilterPipelines,
    shadowReadBindGroups,
    vertexBuffer,
  }: PlanePassOptions,
  encoder: GPUCommandEncoder,
  uniforms: GPUBindGroup,
  vertexCount: number
) => {
  const shadowPass = encoder.beginRenderPass({
    colorAttachments: [
      {
        clearValue: CLEAR,
        loadOp: "clear",
        storeOp: "store",
        view: shadowAtlasView,
      },
    ],
    depthStencilAttachment: {
      depthClearValue: 1.0,
      depthLoadOp: "clear",
      depthStoreOp: "discard",
      view: shadowDepthView,
    },
  });
  shadowPass.setPipeline(shadowAtlasPipeline);
  shadowPass.setBindGroup(0, uniforms);
  shadowPass.setVertexBuffer(0, vertexBuffer);
  for (let i = 0; i < 16; i += 1) {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x0 = col * SHADOW_TILE_W;
    const y0 = row * SHADOW_TILE_H;
    shadowPass.setViewport(x0, y0, SHADOW_TILE_W, SHADOW_TILE_H, 0, 1);
    shadowPass.setScissorRect(x0, y0, SHADOW_TILE_W, SHADOW_TILE_H);
    shadowPass.draw(vertexCount, 1, 0, i);
  }
  shadowPass.end();
  for (let i = 0; i < shadowFilterPipelines.length; i += 1) {
    const filterPass = encoder.beginRenderPass({
      colorAttachments: [
        {
          loadOp: "clear",
          storeOp: "store",
          view: filteredShadowViews[i],
        },
      ],
    });
    filterPass.setPipeline(shadowFilterPipelines[i]);
    filterPass.setBindGroup(0, uniforms);
    filterPass.setBindGroup(1, shadowReadBindGroups[i]);
    filterPass.draw(4);
    filterPass.end();
  }
};

export const drawPlaneMesh = (
  { meshPipeline, vertexBuffer }: PlanePassOptions,
  encoder: GPUCommandEncoder,
  uniforms: GPUBindGroup,
  folds: GPUBindGroup,
  vertexCount: number,
  { colorView, depthView, resolvedView }: BodyTargets
) => {
  const pass = encoder.beginRenderPass({
    colorAttachments: [
      {
        clearValue: CLEAR,
        loadOp: "clear",
        resolveTarget: resolvedView,
        storeOp: "discard",
        view: colorView,
      },
    ],
    depthStencilAttachment: {
      depthClearValue: 1.0,
      depthLoadOp: "clear",
      depthStoreOp: "discard",
      view: depthView,
    },
  });
  pass.setPipeline(meshPipeline);
  pass.setBindGroup(0, uniforms);
  pass.setBindGroup(1, folds);
  pass.setVertexBuffer(0, vertexBuffer);
  pass.draw(vertexCount);
  pass.end();
};
