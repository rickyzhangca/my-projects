import type { LaminateLevel } from "./desk-laminate-tile";

const LAMINATE_TEXTURE_USAGE = 0x06;

/** Uploads the tile's mips, which the desk's worker draws. */
export const createLaminateTexture = (
  device: GPUDevice,
  levels: readonly LaminateLevel[]
) => {
  const size = levels[0]?.size ?? 1;
  const texture = device.createTexture({
    format: "rgba8unorm",
    mipLevelCount: levels.length,
    size: [size, size],
    usage: LAMINATE_TEXTURE_USAGE,
  });
  levels.forEach((level, mipLevel) => {
    device.queue.writeTexture(
      { mipLevel, texture },
      level.data,
      { bytesPerRow: level.size * 4, rowsPerImage: level.size },
      [level.size, level.size]
    );
  });
  return texture;
};
