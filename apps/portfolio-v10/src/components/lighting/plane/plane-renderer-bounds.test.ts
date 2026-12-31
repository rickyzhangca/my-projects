import { expect, it } from "vite-plus/test";

import {
  evaluateOrigamiMesh,
  getOrigamiModel,
  PLANE_HEIGHT,
  PLANE_WIDTH,
} from "@/lib/origami/origami-plane";
import {
  buildPlaneMatrix,
  REST_LOCAL_POSE,
  sampleHoverChargePose,
} from "@/lib/plane/plane-flight";

import {
  PLANE_BODY_MARGIN,
  PLANE_EYE_OFFSET_Y,
  PLANE_PERSPECTIVE,
  viewAround,
} from "./lit-plane-support";
import {
  fitRegion,
  isWorthKeeping,
  measurePlane,
} from "./plane-renderer-bounds";
import type { PlaneRenderFrame } from "./plane-renderer-types";
import {
  MAX_VERTICES,
  packMeshVertices,
  VERTEX_FLOATS,
} from "./plane-renderer-uniforms";

const card = { height: PLANE_HEIGHT, width: PLANE_WIDTH };
const view = viewAround(card, PLANE_BODY_MARGIN, 2);
const vertices = new Float32Array(MAX_VERTICES * VERTEX_FLOATS);

const measure = (
  variant: "arrowhead" | "basic-dart",
  foldProgress: number,
  { glide, lift, pitch, roll } = REST_LOCAL_POSE
) => {
  const count = packMeshVertices(
    evaluateOrigamiMesh(getOrigamiModel(variant), foldProgress),
    vertices
  );
  const cx = PLANE_WIDTH / 2;
  const cy = PLANE_HEIGHT / 2;
  const frame = {
    camera: { x: cx, y: cy + PLANE_EYE_OFFSET_Y, z: PLANE_PERSPECTIVE },
    planePos: { x: cx + glide, y: cy, z: lift },
    rotation: buildPlaneMatrix(0, pitch, roll),
    scale: 1,
  } as PlaneRenderFrame;
  return measurePlane(frame, view, vertices, count, VERTEX_FLOATS);
};

const expectInside = ({
  bottom,
  left,
  right,
  upper,
}: ReturnType<typeof measure>) => {
  expect(left).toBeGreaterThan(0);
  expect(upper).toBeGreaterThan(0);
  expect(right).toBeLessThan(view.pixelWidth);
  expect(bottom).toBeLessThan(view.pixelHeight);
};

it("keeps the paper inside its own canvas, folding and hovering", () => {
  for (const variant of ["arrowhead", "basic-dart"] as const) {
    for (let step = 0; step <= 50; step += 1) {
      expectInside(
        measure(variant, step / 50, { ...REST_LOCAL_POSE, lift: 8, roll: 0 })
      );
      expectInside(measure(variant, 1, sampleHoverChargePose(step / 5)));
    }
  }
});

it("covers the paper in whole canvas pixels and holds its size while it fits", () => {
  const folded = measure("arrowhead", 1);
  const first = fitRegion(folded, view, { height: 0, width: 0 });

  expect(first.x).toBeLessThan(folded.left);
  expect(first.y).toBeLessThan(folded.upper);
  expect(first.x + first.width).toBeGreaterThan(folded.right);
  expect(first.y + first.height).toBeGreaterThan(folded.bottom);
  expect(first.width * first.height).toBeLessThan(
    view.pixelWidth * view.pixelHeight * 0.7
  );
  expect(first.world[0]).toBeCloseTo(first.x / 2 - PLANE_BODY_MARGIN);
  expect(first.world[2]).toBeCloseTo(first.width / 2);

  const flat = fitRegion(measure("arrowhead", 0), view, first);

  expect(flat.height).toBeGreaterThan(first.height);

  const again = fitRegion(folded, view, flat);

  expect([again.width, again.height]).toEqual([flat.width, flat.height]);
});

it("stays on the canvas when the paper is partly or wholly off it", () => {
  const bounds = {
    bottom: 90,
    left: -500,
    low: 0,
    right: -20,
    top: 9,
    upper: 10,
  };
  const region = fitRegion(bounds, view, { height: 128, width: 256 });

  expect(region.x).toBe(0);
  expect(region.x + region.width).toBeLessThanOrEqual(view.pixelWidth);
  expect(region.height).toBe(128);
});

it("keeps targets for a canvas of another size while they serve it", () => {
  const paper = measure("arrowhead", 1);
  const held = fitRegion(paper, view, { height: 0, width: 0 });
  const smaller = { ...view, pixelWidth: held.width - 1 };

  expect(isWorthKeeping(paper, view, held)).toBe(true);
  expect(isWorthKeeping(paper, smaller, held)).toBe(false);
  expect(isWorthKeeping(paper, view, { ...held, width: held.width * 3 })).toBe(
    false
  );
});
