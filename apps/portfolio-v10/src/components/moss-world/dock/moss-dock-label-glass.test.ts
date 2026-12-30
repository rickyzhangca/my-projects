import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { measureLabel } from "./moss-dock-label-glass";

const place = (element: Element | null, y: number, height: number) => {
  if (element) {
    vi.spyOn(element, "getBoundingClientRect").mockReturnValue(
      new DOMRect(100, y, 80, height)
    );
  }
};

describe(measureLabel, () => {
  const dock = document.createElement("nav");
  const screen = document.createElement("div");
  const getLabel = () =>
    dock.querySelector<HTMLElement>("[data-moss-dock-label]");

  beforeEach(() => {
    dock.innerHTML = '<div data-moss-dock-label="" style="opacity: 0.5"></div>';
    screen.innerHTML = "<div data-moss-line></div>";
    place(screen.firstElementChild, 200, 20);
  });

  it("gives the renderer a label over the sky", () => {
    place(getLabel(), 240, 34);

    expect(measureLabel(dock, screen)).toEqual({
      height: 34,
      opacity: 0.5,
      width: 80,
      x: 100,
      y: 240,
    });
    expect(getLabel()?.hasAttribute("data-over-text")).toBe(false);
  });

  it("leaves one over the page's text to CSS, until it is clear of it", () => {
    place(getLabel(), 210, 34);

    expect(measureLabel(dock, screen)).toBeNull();
    expect(getLabel()?.hasAttribute("data-over-text")).toBe(true);

    place(getLabel(), 240, 34);

    expect(measureLabel(dock, screen)).not.toBeNull();
    expect(getLabel()?.hasAttribute("data-over-text")).toBe(false);
  });

  it("draws nothing for a label that is away", () => {
    getLabel()?.style.setProperty("opacity", "0");

    expect(measureLabel(dock, screen)).toBeNull();
    expect(measureLabel(null, null)).toBeNull();
  });
});
