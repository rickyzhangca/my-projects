/**
 * Moss World v3's forest floor, seen straight down like the desk. Geometry comes
 * from `floor.json` (version 3), written by `tools/blender/moss-floor-bake.py`;
 * this module keeps camera framing, focal-point zoom, world-bounds clamping,
 * and iPad screen hit-testing pure so the renderer, component, and tests agree.
 *
 * World px: +x right, +y down, origin at the top-left of the 2400 x 1600 world.
 * At scale 1 one world px is one CSS px.
 */

export interface MossFloorIpad {
  bodyHalf: readonly [number, number];
  glassCornerPx: number;
  glassHalf: readonly [number, number];
  rotationDeg: number;
  screenCornerPx: number;
  screenHalf: readonly [number, number];
  x: number;
  y: number;
}

export interface MossFloor {
  ipad: MossFloorIpad;
  /** Which way across the screen the sunlight falls. */
  sun: { screenDir: readonly [number, number] };
  world: { height: number; width: number };
}

export interface MossCamera {
  /** World px at the viewport's centre. */
  centerX: number;
  centerY: number;
  /** Zoom multiplier relative to `getBaseMossScale` (1.0 = default resting view). */
  zoom: number;
}

export interface MossIpadScreenHit {
  /** 0..1 across the active screen, left to right. */
  u: number;
  /** 0..1 down the active screen, top to bottom. */
  v: number;
}
