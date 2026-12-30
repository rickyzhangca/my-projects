import { describe, expect, it } from "vite-plus/test";

import { getTimelineGeometry } from "./time-machine";
import { getPageLayout, PAGE_ASPECT, PAGE_WIDTHS } from "./time-machine-page";

const SCREENS = [
  { height: 720, width: 1280 },
  { height: 790, width: 1440 },
  { height: 900, width: 1440 },
  { height: 982, width: 1512 },
  { height: 1000, width: 1728 },
  { height: 950, width: 1920 },
  { height: 1300, width: 2560 },
];

describe("an earlier page in its window", () => {
  it.each(SCREENS)("fills it at a width it was shot at: %o", (screen) => {
    const { window } = getTimelineGeometry(screen, 2);
    const { height, scale, width } = getPageLayout(window);

    expect(PAGE_WIDTHS).toContain(width);
    expect(width * scale).toBeCloseTo(window.width);
    expect(height * scale).toBeCloseTo(window.height);
    expect(Math.abs(scale - 1)).toBeLessThan(0.15);
    // The screenshot reaches the window's bottom.
    expect(height).toBeLessThan(width / PAGE_ASPECT);
  });
});
