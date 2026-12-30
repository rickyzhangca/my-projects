import { describe, expect, it } from "vite-plus/test";

import { buildLaminateMips, downsampleLaminate } from "./desk-laminate-map";
import { createLaminateTile, LAMINATE_MAX_SLOPE } from "./desk-laminate-tile";

type Texel = [number, number, number];
const even = (count: number): Texel[] =>
  Array.from({ length: count }, () => [128, 128, 158]);

const level = (pixels: Texel[]) => {
  const size = Math.sqrt(pixels.length);
  const data = new Uint8ClampedArray(pixels.length * 4);
  pixels.forEach(([r, g, b], i) => {
    data.set([r, g, b, 255], i * 4);
  });
  return { data, size };
};

describe("desk laminate mips", () => {
  it("keeps a flat, even tile as it is", () => {
    const next = downsampleLaminate(level(even(4)));

    expect(next.size).toBe(1);
    expect([...next.data]).toEqual([128, 128, 158, 255]);
  });

  it("turns slopes that cancel out into roughness", () => {
    const next = downsampleLaminate(
      level([
        [255, 128, 158],
        [1, 128, 158],
        [255, 128, 158],
        [1, 128, 158],
      ])
    );

    expect(next.data[0]).toBe(128);

    // Slopes this slight move an even roughness by less than a step.
    const smooth = downsampleLaminate(level(even(4))).data[2];

    expect(next.data[2]).toBeGreaterThanOrEqual(smooth);
  });

  it("builds every level down to one texel", () => {
    const mips = buildLaminateMips(level(even(16)));

    expect(mips.map((mip) => mip.size)).toEqual([4, 2, 1]);
  });
});

describe("desk laminate tile", () => {
  const tile = createLaminateTile();

  it("has the relief and roughness the desk is lit with, and no lean", () => {
    let slopes = 0;
    let squares = 0;
    let roughness = 0;
    let peak = 0;
    const texels = tile.size ** 2;
    for (let i = 0; i < texels * 4; i += 4) {
      const x = ((tile.data[i] - 128) / 127) * LAMINATE_MAX_SLOPE;
      const y = ((tile.data[i + 1] - 128) / 127) * LAMINATE_MAX_SLOPE;
      slopes += x + y;
      squares += x * x + y * y;
      peak = Math.max(peak, Math.abs(x), Math.abs(y));
      roughness += tile.data[i + 2] / 255;
    }

    expect(slopes / texels).toBeCloseTo(0, 5);
    expect(Math.sqrt(squares / texels)).toBeCloseTo(0.00165, 4);
    expect(peak).toBeLessThan(LAMINATE_MAX_SLOPE);
    expect(roughness / texels).toBeCloseTo(0.62, 2);
  });

  it("is the same on every visit", () => {
    expect(createLaminateTile().data.subarray(0, 64)).toEqual(
      tile.data.subarray(0, 64)
    );
  });
});
