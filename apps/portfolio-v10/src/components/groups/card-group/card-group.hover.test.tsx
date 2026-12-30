import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { Provider } from "jotai";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";

import { CardStack } from "./card-group";
import { base, callbacks, ROTATE_Y_DEG_RE } from "./card-group-test-helpers";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe(CardStack, () => {
  beforeEach(() => vi.useFakeTimers());

  it("holds a closed company folder hover peek steadily past 200ms and releases on hover end", async () => {
    vi.useRealTimers();
    const actions = callbacks();
    const { container } = render(
      <Provider>
        <CardStack {...base} {...actions} isExpanded={false} />
      </Provider>
    );
    const cover = screen.getByRole("button", { name: "Toggle Test Company" });
    const card0 = container.querySelector<HTMLElement>(
      '[data-repulsion-card-id="one"] > div'
    );
    // Wait for initial entrance + post-toggle peek lock window (700ms).
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 750));
    });
    await waitFor(() =>
      expect(card0?.style.transform).toContain("translateX(24px)")
    );
    fireEvent.pointerEnter(cover, { pointerType: "mouse" });
    // The cover opens on its spine and the card slides straight out right.
    const coverOpen =
      container.querySelector<HTMLElement>("[data-folder-open]");
    await waitFor(() => {
      expect(card0?.style.transform).toContain("translateX(54px)");
      expect(card0?.style.transform).toContain("translateY(16px)");

      const tilt = ROTATE_Y_DEG_RE.exec(coverOpen?.style.transform ?? "");

      expect(Number(tilt?.[1])).toBeCloseTo(-10, 1);
    });
    // Must stay held past the old 200ms twitch timeout while still hovered.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 300));
    });

    expect(card0?.style.transform).toContain("translateX(54px)");
    expect(card0?.style.transform).toContain("translateY(16px)");

    // Releasing hover smoothly returns to resting tucked pose.
    fireEvent.pointerLeave(cover, { pointerType: "mouse" });
    await waitFor(() => {
      expect(card0?.style.transform).toContain("translateX(24px)");
      expect(card0?.style.transform).toContain("translateY(16px)");
    });
  });

  it("closes the hover peek while the folder is dragged", async () => {
    vi.useRealTimers();
    const actions = callbacks();
    const { container } = render(
      <Provider>
        <CardStack {...base} {...actions} isExpanded={false} />
      </Provider>
    );
    const cover = screen.getByRole("button", { name: "Toggle Test Company" });
    const card0 = container.querySelector<HTMLElement>(
      '[data-repulsion-card-id="one"] > div'
    );
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 750));
    });
    fireEvent.pointerEnter(cover, { pointerType: "mouse" });
    await waitFor(() =>
      expect(card0?.style.transform).toContain("translateX(54px)")
    );
    fireEvent.mouseDown(cover, { button: 0, clientX: 10, clientY: 10 });
    fireEvent.mouseMove(window, { clientX: 40, clientY: 50 });
    await waitFor(() =>
      expect(card0?.style.transform).toContain("translateX(24px)")
    );
    // Re-entering mid-drag must not reopen it.
    fireEvent.pointerEnter(cover, { pointerType: "mouse" });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 300));
    });

    expect(card0?.style.transform).toContain("translateX(24px)");

    fireEvent.mouseUp(window);
  });
});
