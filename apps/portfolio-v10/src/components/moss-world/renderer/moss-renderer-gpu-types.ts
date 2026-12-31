import type { buildAsciiGlyphAtlas } from "@/lib/moss/ascii-meadow";

import type { IpadMesh } from "./moss-ipad-mesh";
import type { createMossBlurTargets } from "./moss-renderer-blur";
import type {
  createMossBlurPipelines,
  createMossVolumePipelines,
} from "./moss-renderer-pipelines";
import type { createCloudTargets } from "./moss-renderer-targets";
import type { createSceneTarget } from "./moss-scene-target";

export type CloudTargets = ReturnType<typeof createCloudTargets>;
export type AsciiTargets = ReturnType<CloudTargets["ensureAscii"]>;
export type SceneTarget = ReturnType<typeof createSceneTarget>;
export type BlurTargets = ReturnType<typeof createMossBlurTargets>;
export type BlurPipelines = Awaited<ReturnType<typeof createMossBlurPipelines>>;
export type VolumePipelines = Awaited<
  ReturnType<typeof createMossVolumePipelines>
>;

export interface SharedMossGpu {
  anisoSampler: GPUSampler;
  asciiDrawLayout: GPUBindGroupLayout;
  asciiDrawPipeline: GPURenderPipeline;
  asciiReducePipeline: GPURenderPipeline;
  atlas: ReturnType<typeof buildAsciiGlyphAtlas>;
  atlasView: GPUTextureView;
  blankDark: GPUTexture;
  cloudCoveredPipeline: GPURenderPipeline;
  cloudDetailView: GPUTextureView;
  cloudMipPipeline: GPURenderPipeline;
  cloudFlightPipeline: GPURenderPipeline;
  cloudRaymarchLayout: GPUBindGroupLayout;
  cloudRaymarchPipeline: GPURenderPipeline;
  cloudVolView: GPUTextureView;
  compositePipeline: GPURenderPipeline;
  coversBuffer: GPUBuffer;
  device: GPUDevice;
  format: GPUTextureFormat;
  generateMips: (texture: GPUTexture, levels: number) => void;
  getBlurPipelines: () => Promise<BlurPipelines>;
  getVolumePipelines: () => Promise<VolumePipelines>;
  ipadDepthPipeline: GPURenderPipeline;
  ipadMesh: IpadMesh;
  ipadProLayout: GPUBindGroupLayout;
  ipadProPipeline: GPURenderPipeline;
  lightPipeline: GPUComputePipeline;
  linSampler: GPUSampler;
  nearSampler: GPUSampler;
  oneTexFrameLayout: GPUBindGroupLayout;
  repeatSampler: GPUSampler;
  singleTexLayout: GPUBindGroupLayout;
  twoTexFrameLayout: GPUBindGroupLayout;
  wakeComputeLayout: GPUBindGroupLayout;
  wakePipeline: GPUComputePipeline;
}
