import { expect, it } from "vite-plus/test";

import { MOSS_FLOOR } from "@/lib/moss/moss-floor";
import { fromVector, type Rotation } from "@/lib/moss/moss-rotation";

import { drawAround, getIpadCover } from "./moss-ipad-cover";
import { writeIpad } from "./moss-ipad-frame";
import type { MossRenderFrameState } from "./moss-renderer-types";
import { FRAME, FRAME_FLOATS } from "./moss-shaders";

const { ipad } = MOSS_FLOOR;

const frameOf = (turn?: Rotation, ipadOpacity = 1) => {
  const frame = new Float32Array(FRAME_FLOATS);
  frame.set([1440, 900, ipad.x, ipad.y], FRAME.viewportCam);
  frame[FRAME.scaleTime] = 1;
  const transition = { ipadOpacity, ipadScale: 1 };
  writeIpad(frame, { transition, turn } as MossRenderFrameState, false);
  return frame;
};

it("covers most of what the level iPad hides, and splits the rest once", () => {
  const cover = getIpadCover(frameOf());
  if (!cover) {
    throw new Error("An opaque iPad in view covers part of the sky");
  }
  const [halfW, halfH] = ipad.bodyHalf;

  expect(cover.left).toBeGreaterThan(720 - halfW);
  expect(cover.right).toBeLessThan(720 + halfW);
  expect((cover.right - cover.left) / (2 * halfW)).toBeGreaterThan(0.94);
  expect((cover.bottom - cover.top) / (2 * halfH)).toBeGreaterThan(0.94);

  const areas: number[] = [];
  drawAround(
    { setScissorRect: (_x, _y, w, h) => areas.push(w * h) },
    cover,
    () => undefined
  );
  areas.push((cover.right - cover.left) * (cover.bottom - cover.top));

  expect(areas.reduce((sum, area) => sum + area)).toBe(1440 * 900);
});

it("covers nothing the turned iPad's glass does not", () => {
  const turns = [
    fromVector(0, 1, 0),
    fromVector(0.7, 0.9, 0.3),
    fromVector(0, 2.6, 0.4),
  ];
  for (const turn of turns) {
    const frame = frameOf(turn);
    const cover = getIpadCover(frame);
    if (!cover) {
      throw new Error("The iPad is in view");
    }
    const axis = (at: number, i: number) => frame[at + i];
    for (const px of [cover.left - 720, cover.right - 720]) {
      for (const py of [cover.top - 450, cover.bottom - 450]) {
        // Back along the ray to the glass, as `unturnMossPoint` does.
        const row = (p: number, i: number) => [
          axis(FRAME.ipadAxisX, i) + (p * axis(FRAME.ipadAxisX, 2)) / 2200,
          axis(FRAME.ipadAxisY, i) + (p * axis(FRAME.ipadAxisY, 2)) / 2200,
        ];
        const [a, b] = row(px, 0);
        const [c, d] = row(py, 1);
        const det = a * d - b * c;

        expect(Math.abs((px * d - b * py) / det)).toBeLessThan(
          ipad.bodyHalf[0]
        );
        expect(Math.abs((a * py - c * px) / det)).toBeLessThan(
          ipad.bodyHalf[1]
        );
      }
    }
  }
});

it("covers nothing while the iPad fades", () => {
  expect(getIpadCover(frameOf(undefined, 0.9))).toBeNull();
});
