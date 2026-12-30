import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { measurePlaneClearance } from "./paper-plane-clearance";
import { createScene } from "./paper-plane-clearance-test-helpers";

describe("paper plane hover and variant clearance", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("nudges multiple higher overlapping blockers outward while leaving non-contacting items untouched", () => {
    // Plane center ≈ (732, 569).
    const planeEl = createScene(6, [
      // Left blocker overlapping the tail/upper wing
      { id: "blocker-left", rect: new DOMRect(520, 470, 170, 150), zIndex: 9 },
      // Bottom-right blocker overlapping the lower wing/nose
      {
        id: "blocker-right",
        rect: new DOMRect(740, 560, 160, 150),
        zIndex: 10,
      },
      // Nearby item sitting clearly beside the plane (no contact)
      { id: "non-contact", rect: new DOMRect(960, 500, 180, 200), zIndex: 11 },
      // Lower item overlapping the plane (should not move on hover)
      { id: "lower-item", rect: new DOMRect(640, 500, 140, 140), zIndex: 2 },
    ]);

    const { higherBlockerFaces, offsets } = measurePlaneClearance(
      planeEl,
      "arrowhead",
      "hover"
    );

    expect(higherBlockerFaces).toHaveLength(2);
    expect(offsets.has("non-contact")).toBe(false);
    expect(offsets.has("lower-item")).toBe(false);

    const leftPush = offsets.get("blocker-left");
    const rightPush = offsets.get("blocker-right");

    expect(leftPush).toBeDefined();
    expect(rightPush).toBeDefined();
    // Each blocker is nudged away in its own direction (left vs right/down).
    expect(leftPush?.x).toBeLessThan(0);
    expect(Math.hypot(rightPush?.x ?? 0, rightPush?.y ?? 0)).toBeGreaterThan(
      20
    );
    expect((rightPush?.x ?? 0) > 0 || (rightPush?.y ?? 0) > 0).toBe(true);
  });

  it("subtracts an item's live repulsion transform so re-hovering computes full resting clearance", () => {
    const restRect = new DOMRect(620, 500, 140, 140);
    const resting = measurePlaneClearance(
      createScene(6, [{ id: "blocker", rect: restRect, zIndex: 9 }]),
      "arrowhead",
      "hover"
    ).offsets.get("blocker");
    document.body.innerHTML = "";

    // Same blocker currently displaced by (-80, 20) mid-return.
    const movedRect = new DOMRect(540, 520, 140, 140);
    const rehovered = measurePlaneClearance(
      createScene(6, [
        {
          id: "blocker",
          rect: movedRect,
          repulsionTransform: "matrix(1, 0, 0, 1, -80, 20)",
          zIndex: 9,
        },
      ]),
      "arrowhead",
      "hover"
    ).offsets.get("blocker");

    expect(resting).toBeDefined();
    expect(rehovered?.x).toBeCloseTo(resting?.x ?? 0, 2);
    expect(rehovered?.y).toBeCloseTo(resting?.y ?? 0, 2);
  });

  it("clears the full 3D perspective-magnified hover wingtip, not just the 2D fallback", () => {
    const spec = {
      id: "about",
      rect: new DOMRect(520, 440, 120, 300),
      zIndex: 9,
    };
    const litPush = measurePlaneClearance(
      createScene(6, [spec]),
      "arrowhead",
      "hover",
      true
    ).offsets.get("about");
    document.body.innerHTML = "";
    const domPush = measurePlaneClearance(
      createScene(6, [spec]),
      "arrowhead",
      "hover",
      false
    ).offsets.get("about");

    expect(Math.hypot(litPush?.x ?? 0, litPush?.y ?? 0)).toBeGreaterThan(
      Math.hypot(domPush?.x ?? 0, domPush?.y ?? 0) + 20
    );
  });
});
