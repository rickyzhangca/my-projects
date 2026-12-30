import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { mossTrip, skyPlane } from "@/lib/moss/moss-trip";

import { FRAME, FRAME_FLOATS } from "./moss-shaders";
import { createPlaneTexture, writeSkyPlane } from "./moss-sky-plane";

const write = () => {
  const f = new Float32Array(FRAME_FLOATS);
  writeSkyPlane(f, { centerX: 0, centerY: 0, zoom: 1 }, 1, 800, 600, 1);
  return [...f.subarray(FRAME.planeImage, FRAME.planeImage + 4)];
};

describe("the plane in the sky", () => {
  afterEach(() => {
    skyPlane.image = null;
    mossTrip.type = 0;
  });

  it("reads no further than the drawing it was given", () => {
    skyPlane.image = { density: 2, size: 256, x: 40, y: 60 };

    expect(write()).toEqual([40, 60, 2 / 1024, 0.5]);
  });

  it("is not drawn without one", () => {
    expect(write()).toEqual([0, 0, 0, 0]);
  });

  it("lends the plane a texture for as long as it is there", () => {
    const createTexture = () => ({ createView: vi.fn(), destroy: vi.fn() });
    const device = { createTexture } as unknown as GPUDevice;
    const old = createPlaneTexture(device, "bgra8unorm");
    const plane = createPlaneTexture(device, "bgra8unorm");
    const { target } = skyPlane;
    old.destroy();

    expect(skyPlane.target).toBe(target);

    plane.destroy();

    expect(skyPlane.target).toBeNull();
  });
});
