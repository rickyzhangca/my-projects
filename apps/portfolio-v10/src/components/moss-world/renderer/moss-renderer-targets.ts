import type { SharedMossGpu } from "./moss-renderer-gpu-types";
import { getMipCount } from "./moss-renderer-media";

export const MOSS_TARGET_USAGE = 0x14;
/** Blurred copies of the clouds the iPad mirrors, each half the one before. */
const CLOUD_MIPS = 5;

export const bindMossTextures = (
  shared: SharedMossGpu,
  frameBuffer: GPUBuffer,
  first: GPUTextureView,
  second: GPUTextureView
) =>
  shared.device.createBindGroup({
    entries: [
      { binding: 0, resource: { buffer: frameBuffer } },
      { binding: 1, resource: first },
      { binding: 2, resource: second },
      { binding: 3, resource: shared.linSampler },
    ],
    layout: shared.twoTexFrameLayout,
  });

interface CloudDimensions {
  cellCols: number;
  cellRows: number;
  cloudHeight: number;
  cloudWidth: number;
}

const createAsciiTargets = (
  shared: SharedMossGpu,
  frameBuffer: GPUBuffer,
  { cellCols, cellRows, cloudHeight, cloudWidth }: CloudDimensions,
  cloudColView: GPUTextureView,
  planeView: GPUTextureView
) => {
  const { device } = shared;
  const cloudFlowTex = device.createTexture({
    format: "rgba16float",
    label: "Moss ASCII flow",
    size: [cloudWidth, cloudHeight],
    usage: MOSS_TARGET_USAGE,
  });
  const cellTex = device.createTexture({
    format: "rgba16float",
    label: "Moss ASCII cells",
    size: [cellCols, cellRows],
    usage: MOSS_TARGET_USAGE,
  });
  const cloudFlowView = cloudFlowTex.createView();
  const cellView = cellTex.createView();
  return {
    asciiDrawBindGroup: device.createBindGroup({
      entries: [
        { binding: 0, resource: { buffer: frameBuffer } },
        { binding: 1, resource: cellView },
        { binding: 2, resource: shared.atlasView },
        { binding: 3, resource: { buffer: shared.coversBuffer } },
        { binding: 4, resource: shared.nearSampler },
        { binding: 5, resource: planeView },
        { binding: 6, resource: shared.linSampler },
      ],
      layout: shared.asciiDrawLayout,
    }),
    asciiReduceBindGroup: bindMossTextures(
      shared,
      frameBuffer,
      cloudColView,
      cloudFlowView
    ),
    cellView,
    cloudFlowView,
    destroy: () => {
      cellTex.destroy();
      cloudFlowTex.destroy();
    },
  };
};

export const createCloudTargets = (
  shared: SharedMossGpu,
  frameBuffer: GPUBuffer,
  dimensions: CloudDimensions,
  planeView: GPUTextureView
) => {
  const { device } = shared;
  const cloudColTex = device.createTexture({
    format: "rgba16float",
    label: "Moss cloud color",
    mipLevelCount: Math.min(
      CLOUD_MIPS,
      getMipCount(dimensions.cloudWidth, dimensions.cloudHeight)
    ),
    size: [dimensions.cloudWidth, dimensions.cloudHeight],
    usage: MOSS_TARGET_USAGE,
  });
  const levels = Array.from({ length: cloudColTex.mipLevelCount }, (_, mip) =>
    cloudColTex.createView({ baseMipLevel: mip, mipLevelCount: 1 })
  );
  const [cloudColView] = levels;
  let ascii: ReturnType<typeof createAsciiTargets> | null = null;
  return {
    ...dimensions,
    ensureAscii() {
      ascii ??= createAsciiTargets(
        shared,
        frameBuffer,
        dimensions,
        cloudColView,
        planeView
      );
      return ascii;
    },
    discardAscii() {
      ascii?.destroy();
      ascii = null;
    },
    cloudColView,
    /** Every size of it, for the iPad's reflections. */
    cloudMipView: cloudColTex.createView(),
    /** What each smaller size is drawn into, from the one before. */
    cloudMips: levels.slice(1).map((view, i) => ({
      bindGroup: device.createBindGroup({
        entries: [
          { binding: 0, resource: levels[i] },
          { binding: 1, resource: shared.linSampler },
        ],
        layout: shared.singleTexLayout,
      }),
      view,
    })),
    cloudPresentBindGroup: device.createBindGroup({
      entries: [
        { binding: 0, resource: { buffer: frameBuffer } },
        { binding: 1, resource: cloudColView },
        { binding: 2, resource: shared.linSampler },
      ],
      layout: shared.oneTexFrameLayout,
    }),
    destroy: () => {
      ascii?.destroy();
      cloudColTex.destroy();
    },
  };
};
