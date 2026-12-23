import { createSheetBuilder } from "./origami-plane-builder";
import { DEG } from "./origami-plane-math";
import type { OrigamiModel } from "./origami-plane-types";
import { DART_SHEET_LENGTH, DART_SHEET_WIDTH } from "./origami-plane-types";

// ---------------------------------------------------------------------------
// Model 2: Fold'N Fly #1 — Basic Dart (5 real sequential steps, 0.000px tear!)
// ---------------------------------------------------------------------------
export const buildBasicDartModel = (): OrigamiModel => {
  const W = DART_SHEET_WIDTH;
  const L = DART_SHEET_LENGTH;
  const { finalize, splitAndFold } = createSheetBuilder(W, L);

  // Step 2 (0.00..0.24): Fold top two corners inward at 45° onto Side A, on top.
  splitAndFold({
    axisDir: [-1, -1, 0],
    name: "d2L",
    planeNormal: [1, -1, 0],
    planeOrigin: [L, 0, 0],
    onTop: true,
    window: [0.0, 0.24],
  });
  splitAndFold({
    axisDir: [-1, 1, 0],
    name: "d2R",
    planeNormal: [1, 1, 0],
    planeOrigin: [L, 0, 0],
    onTop: true,
    window: [0.0, 0.24],
  });

  // Step 3 (0.24..0.52): Fold slanted top edges inward again at 22.5° onto Side A, on top.
  const a22 = 22.5 * DEG;
  splitAndFold({
    axisDir: [-Math.cos(a22), -Math.sin(a22), 0],
    name: "d3L",
    planeNormal: [Math.sin(a22), -Math.cos(a22), 0],
    planeOrigin: [L, 0, 0],
    onTop: true,
    window: [0.24, 0.52],
  });
  splitAndFold({
    axisDir: [-Math.cos(a22), Math.sin(a22), 0],
    name: "d3R",
    planeNormal: [Math.sin(a22), Math.cos(a22), 0],
    planeOrigin: [L, 0, 0],
    onTop: true,
    window: [0.24, 0.52],
  });

  // Last: the wings fold down while the body folds in half along its spine.
  // Together, as hands do it: one after the other, the plane stood on edge
  // between them, a line seen from above. The wings turn about the flat
  // sheet's crease, and the body then carries them.
  const alpha = 11.25 * DEG;
  splitAndFold({
    angleRad: -82.8 * DEG,
    axisDir: [-Math.cos(alpha), -Math.sin(alpha), 0],
    name: "wingL",
    planeNormal: [Math.sin(alpha), -Math.cos(alpha), 0],
    planeOrigin: [L, 0, 0],
    window: [0.58, 1.0],
  });
  splitAndFold({
    angleRad: 82.8 * DEG,
    axisDir: [-Math.cos(alpha), Math.sin(alpha), 0],
    name: "wingR",
    planeNormal: [Math.sin(alpha), Math.cos(alpha), 0],
    planeOrigin: [L, 0, 0],
    window: [0.58, 1.0],
  });
  const keelAng = 88.8 * DEG;
  splitAndFold({
    angleRad: keelAng,
    axisDir: [-1, 0, 0],
    name: "keelL",
    planeNormal: [0, -1, 0],
    planeOrigin: [L, 0, 0],
    window: [0.52, 0.9],
  });
  splitAndFold({
    angleRad: -keelAng,
    axisDir: [-1, 0, 0],
    name: "keelR",
    planeNormal: [0, 1, 0],
    planeOrigin: [L, 0, 0],
    window: [0.52, 0.9],
  });

  // Exposed outer panels on Basic Dart: `base` (`zOrder = 0`, rear wing) and
  // topmost `d3` flap (`zOrder <= -2`, front V-flap), excluding tucked `d2` inner nose flaps.
  return finalize(
    "basic-dart",
    "Basic Dart",
    (p) => p.zOrder === 0 || p.zOrder <= -2
  );
};
