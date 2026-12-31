import { expect, it, vi } from "vite-plus/test";

import { drawAround, drawMossIpad, getIpadCover } from "./moss-ipad-sides";
import { FRAME, FRAME_FLOATS } from "./moss-shaders";

const flight = () => {
  const frame = new Float32Array(FRAME_FLOATS);
  frame.set([1440, 900, 1200, 800], FRAME.viewportCam);
  frame[FRAME.scaleTime] = 1;
  frame.set([1200, 800, 1, 0], FRAME.ipadTransform);
  frame.set([350, 270, 9, 29], FRAME.ipadBody);
  frame.set([-0.1, 0, 1.5, 1], FRAME.ipadTilt);
  frame.set([-290, 0], FRAME.ipadSprite + 2);
  frame[FRAME.transition + 3] = -18;
  return frame;
};

it("draws every projected side edge once and restores the full front", () => {
  const frame = flight();
  let clip = [0, 0, 1440, 900];
  const strips: number[][] = [];
  const pass = {
    setScissorRect(...rect: number[]) {
      clip = rect;
    },
    draw(_vertices: number, count = 1, _start = 0, first = 0) {
      if (count === 17) {
        strips.push(clip);
      } else {
        expect(first).toBe(17);
        expect(clip).toEqual([0, 0, 1440, 900]);
      }
    },
  };
  drawMossIpad(pass, frame);
  const coverage = (x: number, y: number) =>
    strips.filter(([l, t, w, h]) => x >= l && x < l + w && y >= t && y < t + h)
      .length;

  expect(coverage(430, 432)).toBe(0);

  for (const depth of [-24, -1]) {
    for (const [x, y] of [
      [0, -262],
      [0, 262],
      [342, 0],
      [330, 248],
    ]) {
      const z = y * Math.sin(-0.1) + depth * Math.cos(-0.1);
      const k = 1.5 / (1 - (1.5 * z) / 1320);
      const py = y * Math.cos(-0.1) - depth * Math.sin(-0.1);

      expect(coverage(430 + x * k, 432 + py * k)).toBe(1);
    }
  }
});

it("skips invisible sides but falls back to uncut sides for yaw", () => {
  const frame = flight();
  const pass = { draw: vi.fn(), setScissorRect: vi.fn() };
  frame[FRAME.ipadTilt + 3] = 0.4;
  drawMossIpad(pass, frame);

  expect(pass.draw.mock.calls).toEqual([[6, 1, 0, 17]]);

  pass.draw.mockClear();
  frame.set([0, 0.1, 1, 1], FRAME.ipadTilt);
  drawMossIpad(pass, frame);

  expect(pass.draw.mock.calls).toEqual([
    [6, 17],
    [6, 1, 0, 17],
  ]);
  expect(pass.setScissorRect).not.toHaveBeenCalled();
});

it("covers only sky that lies wholly behind an opaque iPad", () => {
  const frame = flight();
  const cover = getIpadCover(frame);
  if (!cover) {
    throw new Error("An opaque iPad in view covers part of the sky");
  }

  // Well inside the body on every side, at any depth of the pitched slab.
  expect(cover.left).toBeGreaterThan(430 - 350 * 1.5);
  expect(cover.right).toBeLessThan(430 + 350 * 1.5);
  expect(cover.top).toBeGreaterThan(432 - 270 * 1.5);
  expect(cover.bottom).toBeLessThan(432 + 270 * 1.5);

  const areas: number[] = [];
  drawAround(
    { setScissorRect: (_x, _y, w, h) => areas.push(w * h) },
    cover,
    () => undefined
  );
  areas.push((cover.right - cover.left) * (cover.bottom - cover.top));

  expect(areas.reduce((sum, area) => sum + area)).toBe(1440 * 900);

  frame[FRAME.ipadTilt + 3] = 0.9;

  expect(getIpadCover(frame)).toBeNull();
});
