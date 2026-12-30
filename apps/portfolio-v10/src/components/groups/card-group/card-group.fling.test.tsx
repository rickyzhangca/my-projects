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

  it("flings the cover wide on opening, rests ajar, and lifts it on hover", async () => {
    vi.useRealTimers();
    const actions = callbacks();
    const { container, rerender } = render(
      <Provider>
        <CardStack {...base} {...actions} isExpanded={false} />
      </Provider>
    );
    const cover = screen.getByRole("button", { name: "Toggle Test Company" });
    const coverOpen =
      container.querySelector<HTMLElement>("[data-folder-open]");
    const angle = () =>
      Number(ROTATE_Y_DEG_RE.exec(coverOpen?.style.transform ?? "")?.[1] ?? 0);
    const widest = { value: 0 };
    const sample = () => {
      widest.value = Math.min(widest.value, angle());
    };

    rerender(
      <Provider>
        <CardStack {...base} {...actions} isExpanded />
      </Provider>
    );
    // Wide for a moment: past any hover the closed folder ever shows.
    await waitFor(() => {
      sample();

      expect(widest.value).toBeLessThan(-18);
    });
    // Then it falls back and rests just ajar while the papers lie out.
    await waitFor(() => expect(angle()).toBeCloseTo(-5, 0), { timeout: 3000 });

    // Past the post-toggle lock, a hover lifts the open cover further.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 750));
    });
    fireEvent.pointerEnter(cover, { pointerType: "mouse" });
    await waitFor(() => expect(angle()).toBeCloseTo(-12, 0), {
      timeout: 3000,
    });
    fireEvent.pointerLeave(cover, { pointerType: "mouse" });
    await waitFor(() => expect(angle()).toBeCloseTo(-5, 0), { timeout: 3000 });

    // Closing lays it flat on the papers again.
    rerender(
      <Provider>
        <CardStack {...base} {...actions} isExpanded={false} />
      </Provider>
    );
    await waitFor(() => expect(angle()).toBeCloseTo(0, 0), { timeout: 3000 });
  });

  it("flings the cover open under the press, before the click lands", async () => {
    vi.useRealTimers();
    const actions = callbacks();
    const { container } = render(
      <Provider>
        <CardStack {...base} {...actions} isExpanded={false} />
      </Provider>
    );
    const cover = screen.getByRole("button", { name: "Toggle Test Company" });
    const coverOpen =
      container.querySelector<HTMLElement>("[data-folder-open]");
    const angle = () =>
      Number(ROTATE_Y_DEG_RE.exec(coverOpen?.style.transform ?? "")?.[1] ?? 0);

    fireEvent.pointerDown(cover, { button: 0, clientX: 10, clientY: 10 });
    // Held, not yet released: wide open, and the folder has not toggled.
    await waitFor(() => expect(angle()).toBeLessThan(-18));

    expect(actions.onToggleExpanded).not.toHaveBeenCalled();

    // Sliding off the cover lets go of it, closed.
    fireEvent.pointerLeave(cover, { pointerType: "mouse" });
    await waitFor(() => expect(angle()).toBeCloseTo(0, 0), { timeout: 3000 });
  });

  it("does not fling a folder that mounts open", async () => {
    vi.useRealTimers();
    const { container } = render(
      <Provider>
        <CardStack {...base} {...callbacks()} isExpanded />
      </Provider>
    );
    const coverOpen =
      container.querySelector<HTMLElement>("[data-folder-open]");
    const angles: number[] = [];
    await waitFor(
      () => {
        const value = Number(
          ROTATE_Y_DEG_RE.exec(coverOpen?.style.transform ?? "")?.[1] ?? 0
        );
        angles.push(value);

        expect(value).toBeCloseTo(-5, 0);
      },
      { timeout: 3000 }
    );

    expect(Math.min(...angles)).toBeGreaterThan(-10);
  });
});
