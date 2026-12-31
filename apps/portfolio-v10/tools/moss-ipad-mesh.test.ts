import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";

import { expect, it } from "vite-plus/test";

import { unpackIpadMesh } from "../src/lib/moss/moss-ipad-unpack.ts";

const UNITS_PER_PX = 64;
const MATERIALS = 11;

const assets = join(import.meta.dirname, "../src/assets/moss-world");
const readJson = (name: string) =>
  JSON.parse(readFileSync(join(assets, name), "utf-8"));
const meta: { triangles: number; vertices: number } = readJson("ipad-pro.json");
const load = () =>
  new Uint8Array(gunzipSync(readFileSync(join(assets, "ipad-pro.mesh"))))
    .buffer;

it("unpacks the baked iPad: every index, material and the body's size", () => {
  const { indices, vertices } = unpackIpadMesh(load());

  expect(vertices).toHaveLength(meta.vertices * 6);
  expect(indices).toHaveLength(meta.triangles * 3);
  expect(indices.every((index) => index < meta.vertices)).toBe(true);

  const column = (at: number) => vertices.filter((_, i) => i % 6 === at);
  const [halfW] = readJson("floor.json").ipad.bodyHalf;

  expect(column(0).reduce((a, b) => Math.max(a, b)) / UNITS_PER_PX).toBeCloseTo(
    halfW,
    0
  );
  expect(column(2).reduce((a, b) => Math.max(a, b))).toBe(0);
  expect(new Set(column(3).map((value) => Math.floor(value / 256))).size).toBe(
    MATERIALS
  );
});

it("refuses a mesh cut short", () => {
  expect(() => unpackIpadMesh(load().slice(0, -2))).toThrow("cut short");
});
