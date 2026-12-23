import {
  defaultStyle,
  duration,
  lightStyle,
  makeParticles,
  newFront,
} from "@my-projects/liquid-glass/glass-wave-model";
import type { DotBuffer } from "@my-projects/liquid-glass/glass-wave-renderer";

import { clamp } from "@/lib/math";

import {
  DAY_COLORS,
  NIGHT_COLORS,
  paletteOf,
} from "./playground-sweep-palette";

/**
 * The old controls fade to a ghost as the wave starts: they keep the old
 * rig's colours (a white tab pill, dark labels) on glass already turning,
 * and glared until the front swept them away. The ghost still bends.
 */
const OLD_GHOST = 0.22;
const OLD_FADE_MS = 200;

/** The wave's look for the rig it turns to, and its moving parts. */
export const createSweepWave = (isNight: boolean) => {
  const base = defaultStyle("center");
  base.palette = paletteOf(isNight ? NIGHT_COLORS : DAY_COLORS);
  // By day the popover is white frost: Distortion Waves' look for a light
  // surface (fainter colour, a third of the blur, a near-black edge line and
  // particles, no milky core), as the kit's Sweep takes it since 3.4.9.
  const style = isNight ? base : lightStyle(base);
  const particles = makeParticles(style);
  const dots: DotBuffer = {
    count: 0,
    data: new Float32Array(particles.length * 3),
  };
  return {
    dots,
    front: newFront(),
    particles,
    spot: { a: 0, x: 0, y: 0 },
    style,
    total: duration(style),
  };
};

/**
 * How visible the old controls' ghost is `elapsed` ms into the wave, and
 * whether that differs enough from `current` to place it again.
 */
export const oldGhost = (elapsed: number, current: number) => {
  const fading = clamp(elapsed / OLD_FADE_MS);
  const shown = 1 - (1 - OLD_GHOST) * (1 - (1 - fading) ** 2);
  const fades =
    Math.abs(shown - current) > 0.05 || (fading >= 1 && shown !== current);
  return { fades, shown };
};
