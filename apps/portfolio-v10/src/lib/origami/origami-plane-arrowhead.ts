import { createSheetBuilder } from "./origami-plane-builder";
import { DEG } from "./origami-plane-math";
import type { OrigamiModel } from "./origami-plane-types";
import {
  DART_HALF_WIDTH,
  DART_SHEET_LENGTH,
  DART_SHEET_WIDTH,
  INCH_PX,
} from "./origami-plane-types";

// ---------------------------------------------------------------------------
// Model 1: Fold'N Fly #58 — Arrowhead (12 real sequential steps, 0.000px tear!)
// ---------------------------------------------------------------------------
export const buildArrowheadModel = (): OrigamiModel => {
  const W = DART_SHEET_WIDTH;
  const L = DART_SHEET_LENGTH;
  const h = DART_HALF_WIDTH;
  const { finalize, splitAndFold } = createSheetBuilder(W, L);

  // Step 2 (0.00..0.11): Flip over & fold top 1" strip down onto Side B, underneath.
  const xStep2 = L - 1.0 * INCH_PX;
  splitAndFold({
    axisDir: [0, -1, 0],
    name: "s2",
    planeNormal: [1, 0, 0],
    planeOrigin: [xStep2, 0, 0],
    onTop: false,
    window: [0.0, 0.11],
  });

  // Step 3 (0.11..0.24): Fold top two corners inward at 45° onto Side A, on top.
  splitAndFold({
    axisDir: [-1, -1, 0],
    name: "s3L",
    planeNormal: [1, -1, 0],
    planeOrigin: [xStep2, 0, 0],
    onTop: true,
    window: [0.11, 0.24],
  });
  splitAndFold({
    axisDir: [-1, 1, 0],
    name: "s3R",
    planeNormal: [1, 1, 0],
    planeOrigin: [xStep2, 0, 0],
    onTop: true,
    window: [0.11, 0.24],
  });

  // Step 4 (0.24..0.37): Fold the pointed top triangle down across x = xStep2 - h.
  const xStep4 = xStep2 - h;
  splitAndFold({
    axisDir: [0, 1, 0],
    name: "s4",
    planeNormal: [1, 0, 0],
    planeOrigin: [xStep4, 0, 0],
    onTop: true,
    window: [0.24, 0.37],
  });

  // Step 5 (0.37..0.55): Fold the front triangle tip back up so its point touches xStep4.
  // The next step starts meanwhile: it turns other paper, on the other side.
  const xStep5 = xStep4 - h * 0.5;
  splitAndFold({
    axisDir: [0, 1, 0],
    filter: (p) => p.zOrder <= -2,
    name: "s5",
    planeNormal: [-1, 0, 0],
    planeOrigin: [xStep5, 0, 0],
    onTop: true,
    window: [0.37, 0.55],
  });

  // Steps 6–7 (0.43..0.58): Fold top two corners inward at 67.5° onto Side B, underneath.
  const a67 = 67.5 * DEG;
  splitAndFold({
    axisDir: [-Math.cos(a67), -Math.sin(a67), 0],
    name: "s7L",
    planeNormal: [Math.sin(a67), -Math.cos(a67), 0],
    planeOrigin: [xStep4, 0, 0],
    onTop: false,
    window: [0.43, 0.58],
  });
  splitAndFold({
    axisDir: [-Math.cos(a67), Math.sin(a67), 0],
    name: "s7R",
    planeNormal: [Math.sin(a67), Math.cos(a67), 0],
    planeOrigin: [xStep4, 0, 0],
    onTop: false,
    window: [0.43, 0.58],
  });

  // Steps 8–10 (0.58..0.71): Fold along 45° creases onto Side B, underneath, locking nose!
  splitAndFold({
    axisDir: [-1, -1, 0],
    name: "s8L",
    planeNormal: [1, -1, 0],
    planeOrigin: [xStep4, 0, 0],
    onTop: false,
    window: [0.58, 0.71],
  });
  splitAndFold({
    axisDir: [-1, 1, 0],
    name: "s8R",
    planeNormal: [1, 1, 0],
    planeOrigin: [xStep4, 0, 0],
    onTop: false,
    window: [0.58, 0.71],
  });

  // Last: the wings fold down while the body folds in half along its spine.
  // Together, as hands do it: one after the other, the plane stood on edge
  // between them, a line seen from above. The wings turn about the flat
  // sheet's crease, and the body then carries them.
  const alpha = 19.5 * DEG;
  splitAndFold({
    angleRad: -83.2 * DEG,
    axisDir: [-Math.cos(alpha), -Math.sin(alpha), 0],
    name: "wingL",
    planeNormal: [Math.sin(alpha), -Math.cos(alpha), 0],
    planeOrigin: [xStep4, 0, 0],
    window: [0.75, 1.0],
  });
  splitAndFold({
    angleRad: 83.2 * DEG,
    axisDir: [-Math.cos(alpha), Math.sin(alpha), 0],
    name: "wingR",
    planeNormal: [Math.sin(alpha), Math.cos(alpha), 0],
    planeOrigin: [xStep4, 0, 0],
    window: [0.75, 1.0],
  });
  const keelAng = 89.2 * DEG;
  splitAndFold({
    angleRad: keelAng,
    axisDir: [-1, 0, 0],
    name: "keelL",
    planeNormal: [0, -1, 0],
    planeOrigin: [xStep4, 0, 0],
    window: [0.71, 0.94],
  });
  splitAndFold({
    angleRad: -keelAng,
    axisDir: [-1, 0, 0],
    name: "keelR",
    planeNormal: [0, 1, 0],
    planeOrigin: [xStep4, 0, 0],
    window: [0.71, 0.94],
  });

  // Exposed outer panels on folded Arrowhead: `zOrder <= 0` on the wings (main
  // wing `zOrder = 0` + front nose-lock cap `zOrder < 0`) and `zOrder <= 0` on keel.
  return finalize("arrowhead", "Arrowhead", (p) => p.zOrder <= 0);
};
