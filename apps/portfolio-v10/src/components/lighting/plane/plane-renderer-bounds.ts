import type { PlaneRenderFrame, PlaneView } from "./plane-renderer-types";

/** The paper as seen, in canvas pixels, and how high off the desk it reaches. */
export interface PlaneBounds {
  bottom: number;
  left: number;
  /** Lowest point, in world px: below the desk where a sheet leans. */
  low: number;
  right: number;
  /** Highest point above the desk, in world px. */
  top: number;
  upper: number;
}

/** The rectangle the mesh's targets cover: whole canvas pixels, and world px. */
export interface PlaneRegion {
  height: number;
  width: number;
  /** x, y, width, height. */
  world: readonly [number, number, number, number];
  x: number;
  y: number;
}

/** As `projectWorld` in the shader. */
const NEAR_DISTANCE = 80;
/** Room for the antialiased edge. */
const EDGE_PX = 2;
/** Targets grow in steps, so a swinging flap does not reallocate each frame. */
const STEP_PX = 64;
/** And with room to spare once they have grown: in flight they go on to. */
const GROWTH = 1.25;
/** Larger than the paper needs by this much a side, they are made again. */
const MAX_SLACK = 2;

export const measurePlane = (
  { camera, planePos, rotation, scale }: PlaneRenderFrame,
  { pixelHeight, pixelWidth, viewport }: PlaneView,
  vertices: Float32Array,
  vertexCount: number,
  stride: number
): PlaneBounds => {
  const [ax, ay, az, bx, by, bz, cx, cy, cz] = rotation;
  let left = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  let upper = Number.POSITIVE_INFINITY;
  let bottom = Number.NEGATIVE_INFINITY;
  let top = 0;
  let low = Number.POSITIVE_INFINITY;
  for (let at = 0; at < vertexCount * stride; at += stride) {
    const x = vertices[at] * scale;
    const y = vertices[at + 1] * scale;
    const z = vertices[at + 2] * scale;
    const height = planePos.z + cx * x + cy * y + cz * z;
    const near = camera.z / Math.max(camera.z - height, NEAR_DISTANCE);
    const seenX =
      camera.x + (planePos.x + ax * x + ay * y + az * z - camera.x) * near;
    const seenY =
      camera.y + (planePos.y + bx * x + by * y + bz * z - camera.y) * near;
    left = Math.min(left, seenX);
    right = Math.max(right, seenX);
    upper = Math.min(upper, seenY);
    bottom = Math.max(bottom, seenY);
    top = Math.max(top, height);
    low = Math.min(low, height);
  }
  const scaleX = pixelWidth / viewport.width;
  const scaleY = pixelHeight / viewport.height;
  return {
    bottom: (bottom - viewport.y) * scaleY,
    left: (left - viewport.x) * scaleX,
    low,
    right: (right - viewport.x) * scaleX,
    top,
    upper: (upper - viewport.y) * scaleY,
  };
};

/** The size a side of the targets needs, and where it starts on the canvas. */
const fitSide = (from: number, to: number, held: number, canvas: number) => {
  const start = Math.min(Math.max(Math.floor(from) - EDGE_PX, 0), canvas);
  const end = Math.min(Math.max(Math.ceil(to) + EDGE_PX, 0), canvas);
  const needed = Math.max(end - start, 1);
  const size =
    needed <= held
      ? held
      : Math.min(
          canvas,
          Math.ceil((needed * (held > 0 ? GROWTH : 1)) / STEP_PX) * STEP_PX
        );
  return { size, start: Math.min(start, canvas - size) };
};

/**
 * Where to draw the paper, given the size its targets already have: the same
 * size again while the paper fits in it, or a larger one.
 */
export const fitRegion = (
  bounds: PlaneBounds,
  { pixelHeight, pixelWidth, viewport }: PlaneView,
  held: { height: number; width: number }
): PlaneRegion => {
  const across = fitSide(bounds.left, bounds.right, held.width, pixelWidth);
  const down = fitSide(bounds.upper, bounds.bottom, held.height, pixelHeight);
  const pixelX = viewport.width / pixelWidth;
  const pixelY = viewport.height / pixelHeight;
  return {
    height: down.size,
    width: across.size,
    world: [
      viewport.x + across.start * pixelX,
      viewport.y + down.start * pixelY,
      across.size * pixelX,
      down.size * pixelY,
    ],
    x: across.start,
    y: down.start,
  };
};

/**
 * Whether targets made for a canvas of another size still serve: they have to
 * lie on the new one, and hold the paper without much to spare.
 */
export const isWorthKeeping = (
  bounds: PlaneBounds,
  view: PlaneView,
  held: { height: number; width: number }
) => {
  const least = fitRegion(bounds, view, { height: 0, width: 0 });
  return (
    held.width <= view.pixelWidth &&
    held.height <= view.pixelHeight &&
    held.width <= least.width * MAX_SLACK &&
    held.height <= least.height * MAX_SLACK
  );
};
