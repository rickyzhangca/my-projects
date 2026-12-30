import { describe, expect, it } from "vite-plus/test";

import { createTransformCache, getFallScale } from "./lamp-transforms";

describe(getFallScale, () => {
  it("reads only the entrance's own scale, and 1 at rest", () => {
    const camera = document.createElement("div");
    const wrapper = document.createElement("div");
    const face = document.createElement("div");
    camera.style.transform = "matrix(2, 0, 0, 2, 0, 0)";
    wrapper.className = "canvas-entrance-item";
    camera.append(wrapper);
    wrapper.append(face);
    document.body.append(camera);

    expect(getFallScale(face, createTransformCache())).toBe(1);

    wrapper.style.transform = "matrix(1.24, 0, 0, 1.24, 0, 0)";

    expect(getFallScale(face, createTransformCache())).toBeCloseTo(1.24, 5);
    expect(getFallScale(camera, createTransformCache())).toBe(1);

    camera.remove();
  });
});
