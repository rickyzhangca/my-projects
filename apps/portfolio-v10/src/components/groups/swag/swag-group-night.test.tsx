import { act, cleanup, render } from "@testing-library/react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";

import { SwagGroup } from "./swag-group";
import { Providers, props } from "./swag-group-test-helpers";

beforeEach(() => vi.useFakeTimers());

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("Sticker night light", () => {
  it("fades with each sticker's distance from the tube", () => {
    const { container } = render(<SwagGroup {...props()} isExpanded />, {
      wrapper: Providers,
    });
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    const lights = [...container.querySelectorAll<HTMLElement>(".swag-night")];
    const far = lights.map((light) =>
      Number(light.style.getPropertyValue("--swag-far"))
    );

    expect(far.length).toBeGreaterThan(1);
    expect(far.every((value) => value >= 0 && value <= 1)).toBe(true);
    // The first row runs away from the tube.
    expect(far[1]).toBeGreaterThan(far[0] ?? 1);

    for (const light of lights) {
      expect(light.style.getPropertyValue("--swag-art")).toMatch(
        /^url\(".+"\)$/u
      );
    }
  });
});
