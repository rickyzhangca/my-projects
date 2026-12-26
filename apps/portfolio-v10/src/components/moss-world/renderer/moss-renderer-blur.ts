import { createMossFrostScissors } from "@/lib/moss/moss-frost";

import type { SharedMossGpu } from "./moss-renderer-gpu-types";
import { bindMossTextures, MOSS_TARGET_USAGE } from "./moss-renderer-targets";

/**
 * The softened scene the glass is drawn from. It has a texel for every 2 CSS px
 * whatever the screen's density, so the blur's 4.2 texels are 8.4 CSS px on all.
 */
export const createMossBlurTargets = (
  shared: SharedMossGpu,
  frameBuffer: GPUBuffer,
  scene: GPUTexture,
  sceneView: GPUTextureView,
  dpr: number
) => {
  const { device, linSampler, singleTexLayout } = shared;
  const texture = (divisor: number, label: string) =>
    device.createTexture({
      format: "rgba8unorm",
      label,
      size: [
        Math.ceil(scene.width / divisor),
        Math.ceil(scene.height / divisor),
      ],
      usage: MOSS_TARGET_USAGE,
    });
  const half = texture(2, "Moss frost half");
  const softA = texture(2 * dpr, "Moss frost A");
  const softB = texture(2 * dpr, "Moss frost B");
  const halfView = half.createView();
  const softViewA = softA.createView();
  const softViewB = softB.createView();
  const single = (view: GPUTextureView) =>
    device.createBindGroup({
      entries: [
        { binding: 0, resource: view },
        { binding: 1, resource: linSampler },
      ],
      layout: singleTexLayout,
    });
  return {
    blurHBindGroup: single(softViewA),
    blurVBindGroup: single(softViewB),
    compositeBindGroup: bindMossTextures(
      shared,
      frameBuffer,
      sceneView,
      softViewA
    ),
    destroy: () => {
      half.destroy();
      softA.destroy();
      softB.destroy();
    },
    down1BindGroup: single(sceneView),
    down2BindGroup: single(halfView),
    halfView,
    softViewA,
    softViewB,
    scissors: createMossFrostScissors(scene, half, softA),
  };
};
