import { MOSS_IPAD_EYE } from "@/lib/moss/moss-ipad-plane";

import { FRAME } from "./moss-shaders";

/** From here on nothing of the sky behind the iPad shows through it. */
const OPAQUE = 0.999;
/** A rounded corner lies this share of its radius inside the box's own. */
const CORNER_INSET = 0.3;
/** The iPad turns between two frames of the sky: less of it is sure cover. */
const TURNED_SHARE = 0.86;

/** A rectangle in a frame `width` by `height`, in its pixels. */
interface ScreenBox {
  bottom: number;
  height: number;
  left: number;
  right: number;
  top: number;
  width: number;
}

/** The cover glass's corners as the shader's camera sees them, from its centre. */
const getCorners = (f: Float32Array) => {
  const inset = f[FRAME.ipadBody + 3] * CORNER_INSET + 2;
  const zoom = f[FRAME.ipadTilt + 2];
  const halfW = (f[FRAME.ipadBody] - inset) * zoom;
  const halfH = (f[FRAME.ipadBody + 1] - inset) * zoom;
  return [
    [-halfW, -halfH],
    [halfW, -halfH],
    [halfW, halfH],
    [-halfW, halfH],
  ].map(([x, y]) => {
    const at = (axis: number) =>
      x * f[FRAME.ipadAxisX + axis] + y * f[FRAME.ipadAxisY + axis];
    const k = f[FRAME.scaleTime] / (1 - at(2) / MOSS_IPAD_EYE);
    return [at(0) * k, at(1) * k];
  });
};

/** The part of the frame that lies behind an opaque iPad, or null. */
export const getIpadCover = (f: Float32Array): ScreenBox | null => {
  if (f[FRAME.ipadTilt + 3] < OPAQUE) {
    return null;
  }
  const corners = getCorners(f);
  const halfW = Math.max(...corners.map(([x]) => Math.abs(x)));
  const halfH = Math.max(...corners.map(([, y]) => Math.abs(y)));
  // The largest box of these proportions that no side of the glass cuts.
  let share = 1;
  for (const [i, [ax, ay]] of corners.entries()) {
    const [bx, by] = corners[(i + 1) % corners.length];
    const nx = by - ay;
    const ny = ax - bx;
    const reach = Math.abs(nx) * halfW + Math.abs(ny) * halfH;
    share = Math.min(share, Math.abs(ax * nx + ay * ny) / Math.max(reach, 1));
  }
  if (f[FRAME.ipadAxisZ + 2] < OPAQUE) {
    share *= TURNED_SHARE;
  }
  const width = f[FRAME.viewportCam];
  const height = f[FRAME.viewportCam + 1];
  const scale = f[FRAME.scaleTime];
  const x =
    width / 2 +
    scale *
      (f[FRAME.ipadTransform] +
        f[FRAME.ipadSprite + 2] -
        f[FRAME.viewportCam + 2]);
  const y =
    height / 2 +
    scale *
      (f[FRAME.ipadTransform + 1] +
        f[FRAME.ipadSprite + 3] +
        f[FRAME.transition + 3] -
        f[FRAME.viewportCam + 3]);
  const left = Math.max(0, Math.ceil(x - halfW * share) + 1);
  const right = Math.min(width, Math.floor(x + halfW * share) - 1);
  const top = Math.max(0, Math.ceil(y - halfH * share) + 1);
  const bottom = Math.min(height, Math.floor(y + halfH * share) - 1);
  return left >= right || top >= bottom
    ? null
    : { bottom, height, left, right, top, width };
};

/** Draws the frame but for `box`, in strips that never overlap. */
export const drawAround = (
  pass: Pick<GPURenderPassEncoder, "setScissorRect">,
  { bottom, height, left, right, top, width }: ScreenBox,
  draw: () => void
) => {
  const strip = (x: number, y: number, w: number, h: number) => {
    if (w > 0 && h > 0) {
      pass.setScissorRect(x, y, w, h);
      draw();
    }
  };
  strip(0, 0, width, top);
  strip(0, bottom, width, height - bottom);
  strip(0, top, left, bottom - top);
  strip(right, top, width - right, bottom - top);
};
