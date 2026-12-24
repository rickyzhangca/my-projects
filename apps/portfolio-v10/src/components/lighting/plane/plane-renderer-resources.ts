import type { PaperPlaneVariant } from "@/lib/origami/origami-plane";

import {
  cachePerDevice,
  compileShader,
  createMipmappedTextureArray,
} from "../gpu/gpu";
import { VARIANT_BAKE_URLS } from "./plane-bake-urls";
import shaderSource from "./plane-mesh-shader.wgsl?receiver";
import {
  loadBakedMapsTexture,
  loadBakedPrtTexture,
} from "./plane-renderer-bakes";
import { createPlanePipelines } from "./plane-renderer-pipelines";
import { rasterizeSharedSheet } from "./plane-renderer-sheet";

export interface VariantBakeTextures {
  mapsTexture: GPUTexture;
  prtTexture: GPUTexture;
}

const cacheVariantBake = (variant: PaperPlaneVariant) =>
  cachePerDevice(async ({ device }): Promise<VariantBakeTextures> => {
    const urls = VARIANT_BAKE_URLS[variant];
    const [mapsTexture, prtTexture] = await Promise.all([
      loadBakedMapsTexture(device, urls.maps),
      loadBakedPrtTexture(device, urls.prt),
    ]);
    return { mapsTexture, prtTexture };
  });

const variantBakes = {
  arrowhead: cacheVariantBake("arrowhead"),
  "basic-dart": cacheVariantBake("basic-dart"),
};

export const loadPlaneBake = (variant: PaperPlaneVariant) =>
  variantBakes[variant]();

export const getSharedResources = cachePerDevice(async (gpu) => {
  // The pipelines compile off this thread while it rasterises the sheet.
  const [pipelines, sheetTexture] = await Promise.all([
    compileShader(gpu.device, shaderSource).then((module) =>
      createPlanePipelines(gpu, module)
    ),
    rasterizeSharedSheet().then((layers) =>
      createMipmappedTextureArray(gpu.device, layers)
    ),
  ]);

  const sampler = gpu.device.createSampler({
    addressModeU: "clamp-to-edge",
    addressModeV: "clamp-to-edge",
    magFilter: "linear",
    maxAnisotropy: 8,
    minFilter: "linear",
    mipmapFilter: "linear",
  });

  return {
    ...pipelines,
    sampler,
    sheetTexture,
  };
});
