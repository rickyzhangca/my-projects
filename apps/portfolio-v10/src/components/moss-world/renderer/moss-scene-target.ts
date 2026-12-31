import type { SharedMossGpu } from "./moss-renderer-gpu-types";
import { SCENE_DEPTH, SCENE_SAMPLES } from "./moss-renderer-pipelines";
import { bindMossTextures, MOSS_TARGET_USAGE } from "./moss-renderer-targets";

const ATTACHMENT = 0x10;
const TRANSIENT_ATTACHMENT = 0x20;

/**
 * The scene's samples and depth live only within its pass: where the browser
 * lets them, they stay in the GPU's tile memory and take none of their own.
 */
const createSamples = (
  device: GPUDevice,
  format: GPUTextureFormat,
  size: [number, number]
) =>
  device.createTexture({
    format,
    label: "Moss samples",
    sampleCount: SCENE_SAMPLES,
    size,
    usage:
      ATTACHMENT +
      ("TRANSIENT_ATTACHMENT" in GPUTextureUsage ? TRANSIENT_ATTACHMENT : 0),
  });

export const createSceneTarget = (
  shared: SharedMossGpu,
  frameBuffer: GPUBuffer,
  width: number,
  height: number
) => {
  const sceneTex = shared.device.createTexture({
    format: "rgba8unorm",
    label: "Moss scene",
    size: [width, height],
    usage: MOSS_TARGET_USAGE,
  });
  const sceneView = sceneTex.createView();
  const size: [number, number] = [width, height];
  const samples = createSamples(shared.device, "rgba8unorm", size);
  const depth = createSamples(shared.device, SCENE_DEPTH, size);
  return {
    compositeBindGroup: bindMossTextures(
      shared,
      frameBuffer,
      sceneView,
      sceneView
    ),
    depthView: depth.createView(),
    destroy: () => {
      depth.destroy();
      samples.destroy();
      sceneTex.destroy();
    },
    samplesView: samples.createView(),
    sceneTex,
    sceneView,
  };
};
