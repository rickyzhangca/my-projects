import { describe, expect, it } from "vite-plus/test";

import {
  getDockMagnification,
  getMossDockPeak,
  getMossDockSlot,
  MOSS_DOCK_MAX_SCALE,
  MOSS_DOCK_REACH,
} from "./moss-dock";
import { getDockBorders } from "./moss-dock-drag";
import {
  getMossDockWidth,
  MOSS_DOCK_GAP,
  MOSS_DOCK_ICON,
} from "./moss-screen-layout";

const SLOT = MOSS_DOCK_ICON + MOSS_DOCK_GAP;

describe("dock magnification", () => {
  it("peaks under the pointer and falls back to rest 3.4 slots away", () => {
    expect(getDockMagnification(0)).toBe(MOSS_DOCK_MAX_SCALE);
    expect(MOSS_DOCK_REACH).toBeCloseTo(3.4 * SLOT);
    expect(getDockMagnification(MOSS_DOCK_REACH)).toBe(1);
    expect(getDockMagnification(10 * SLOT)).toBe(1);
  });

  it("falls off smoothly with distance", () => {
    const samples = [0, 0.5, 1, 1.5, 2, 2.5, 3].map((slots) =>
      getDockMagnification(slots * SLOT)
    );
    for (let i = 1; i < samples.length; i += 1) {
      expect(samples[i]).toBeLessThan(samples[i - 1]);
    }
    // Measured on macOS: ~1.5 slots away an icon keeps ~60% of the boost.
    const share =
      (getDockMagnification(1.5 * SLOT) - 1) / (MOSS_DOCK_MAX_SCALE - 1);

    expect(share).toBeCloseTo(0.6, 1);
  });
});

describe("dock magnification in a narrow window", () => {
  const COUNT = 11;
  const rest = getMossDockWidth(COUNT);

  it("is whole with room to spare, and none where the icons only just fit", () => {
    expect(getMossDockPeak(COUNT, Number.POSITIVE_INFINITY)).toBe(2);
    expect(getMossDockPeak(COUNT, rest + 300)).toBe(2);
    expect(getMossDockPeak(COUNT, rest)).toBe(1);
    expect(getMossDockPeak(COUNT, rest - 200)).toBe(1);
  });

  it("never widens the dock past its room, wherever the pointer is", () => {
    for (const room of [rest + 20, rest + 90, rest + 150]) {
      const peak = getMossDockPeak(COUNT, room);

      expect(peak).toBeGreaterThan(1);

      for (let x = -rest / 2; x <= rest / 2; x += 5) {
        const borders = getDockBorders(COUNT, 0, x, peak);
        // The pane ends half a gap past the outer slots.
        const width = (borders.at(-1) ?? 0) - borders[0] + MOSS_DOCK_GAP;

        expect(width).toBeLessThan(room + 0.5);
      }
    }
  });
});

describe("dock slots", () => {
  it("rests at the icon plus half a gap on either side", () => {
    expect(getMossDockSlot(1)).toEqual({
      height: MOSS_DOCK_ICON,
      paddingInline: MOSS_DOCK_GAP / 2,
      width: SLOT,
    });
  });

  it("grows its gaps with the icon, as macOS does", () => {
    const slot = getMossDockSlot(2);

    expect(slot.width - slot.paddingInline * 2).toBe(MOSS_DOCK_ICON * 2);
    expect(slot.paddingInline * 2).toBe(MOSS_DOCK_GAP * 2);
  });
});
