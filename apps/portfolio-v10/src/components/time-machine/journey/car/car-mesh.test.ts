import { describe, expect, it } from "vite-plus/test";

import packed from "@/assets/timecar/delorean-mesh.bin?url&inline";

import { ATLAS_STEPS, readCarMesh, SURFACE } from "./car-mesh";

const response = await fetch(packed);
const stream = response.body?.pipeThrough(new DecompressionStream("gzip"));
const mesh = readCarMesh(await new Response(stream).arrayBuffer());

const getSpan = (axis: number) => {
  let low = Number.POSITIVE_INFINITY;
  let high = Number.NEGATIVE_INFINITY;
  for (let i = axis; i < mesh.positions.length; i += 3) {
    low = Math.min(low, mesh.positions[i]);
    high = Math.max(high, mesh.positions[i]);
  }
  return { high, low };
};

describe("the car's mesh", () => {
  it("is a car, in metres, standing on the road", () => {
    const [long, wide, tall] = [0, 1, 2].map(getSpan);

    expect(long.high - long.low).toBeCloseTo(4.2, 0);
    expect(wide.high - wide.low).toBeGreaterThan(1.7);
    expect(wide.high - wide.low).toBeLessThan(2.4);
    expect(Math.abs(tall.low)).toBeLessThan(0.05);
    expect(tall.high).toBeLessThan(1.6);
  });

  it("only has triangles between its own vertices", () => {
    const count = mesh.positions.length / 3;

    expect(mesh.index.length % 3).toBe(0);
    expect(mesh.index.every((vertex) => vertex < count)).toBe(true);
    // Every one of them is used: more than 16 bits' worth.
    expect(new Set(mesh.index).size).toBe(count);
  });

  it("has a place on the atlas for every vertex", () => {
    expect(mesh.atlas.length / 2).toBe(mesh.positions.length / 3);
    expect(mesh.atlas.every((at) => at <= ATLAS_STEPS)).toBe(true);
  });

  it("has its windows last, over the cabin", () => {
    const { glassFrom, index, surfaces } = mesh;
    const isGlass = (vertex: number) =>
      surfaces[vertex * SURFACE.bytes + SURFACE.kind] >= 16;

    expect(glassFrom).toBeGreaterThan(0);
    expect(index.subarray(0, glassFrom).some(isGlass)).toBe(false);
    expect(index.subarray(glassFrom).every(isGlass)).toBe(true);
  });
});
