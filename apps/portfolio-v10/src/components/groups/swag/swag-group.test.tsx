import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";

import { SWAG_RETURN_MS, SwagGroup } from "./swag-group";
import { Providers, props } from "./swag-group-test-helpers";

beforeEach(() => vi.useFakeTimers());

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe(SwagGroup, () => {
  it("keeps packed stickers in the bag and exposes all items on expansion", () => {
    const actions = props();
    const { rerender } = render(<SwagGroup {...actions} isExpanded={false} />, {
      wrapper: Providers,
    });

    // The bag draws the packed pile itself; no sticker buttons are mounted.
    expect(screen.queryAllByRole("img")).toHaveLength(0);

    const cover = screen.getByRole("button", {
      name: "Toggle swag collection",
    });
    fireEvent.keyDown(cover, { key: "Enter" });

    expect(actions.onToggleExpanded).toHaveBeenCalledOnce();

    rerender(<SwagGroup {...actions} isExpanded={true} />);
    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(screen.getAllByRole("img")).toHaveLength(12);
    expect(cover.getAttribute("aria-expanded")).toBe("true");
    expect(
      screen
        .getAllByRole("img")
        .every((image) => image.getAttribute("loading") === "lazy")
    ).toBe(true);

    rerender(<SwagGroup {...actions} isExpanded={false} />);

    // Items remain mounted briefly to glide back in, then unmount after SWAG_RETURN_MS.
    expect(screen.getAllByRole("img")).toHaveLength(12);

    act(() => {
      vi.advanceTimersByTime(SWAG_RETURN_MS + 50);
    });

    expect(screen.queryAllByRole("img")).toHaveLength(0);
  });

  it("keeps the pile inside the bag while a mouse hovers it", () => {
    render(<SwagGroup {...props()} isExpanded={false} />, {
      wrapper: Providers,
    });
    const cover = screen.getByRole("button", {
      name: "Toggle swag collection",
    });
    act(() => {
      vi.advanceTimersByTime(800);
    });
    fireEvent.pointerMove(cover, { pointerType: "mouse" });
    act(() => {
      vi.advanceTimersByTime(1000);
    });

    // The bag draws the pile rising toward the zip; no sticker leaves it.
    expect(screen.queryAllByRole("img")).toHaveLength(0);

    fireEvent.pointerLeave(cover, { pointerType: "mouse" });
  });

  it("renders swag before the tooltip module loads, then upgrades it", async () => {
    vi.useRealTimers();
    render(<SwagGroup {...props()} isExpanded={true} />, {
      wrapper: Providers,
    });

    expect(screen.getAllByRole("img")).toHaveLength(12);

    await screen.findAllByRole("button", { name: "Swag 0" });
    await waitFor(() =>
      expect(
        document.querySelectorAll('[data-slot="tooltip-trigger"]')
      ).toHaveLength(12)
    );

    expect(screen.getAllByRole("img")).toHaveLength(12);
  });

  it("preloads labels once the page goes idle, so stickers pour out labelled", async () => {
    vi.useRealTimers();
    const actions = props();
    const { rerender } = render(<SwagGroup {...actions} isExpanded={false} />, {
      wrapper: Providers,
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 1100));
    });
    rerender(<SwagGroup {...actions} isExpanded={true} />);

    expect(
      document.querySelectorAll('[data-slot="tooltip-trigger"]')
    ).toHaveLength(12);
  });

  it("handles cover click, cancellation and dragging independently", () => {
    const actions = props();
    render(<SwagGroup {...actions} isExpanded={false} />, {
      wrapper: Providers,
    });
    const cover = screen.getByRole("button", {
      name: "Toggle swag collection",
    });
    fireEvent.pointerDown(cover, { button: 0, clientX: 10, clientY: 10 });
    fireEvent.pointerCancel(cover);
    fireEvent.pointerUp(cover, { clientX: 10, clientY: 10 });

    expect(actions.onToggleExpanded).not.toHaveBeenCalled();

    fireEvent.pointerDown(cover, { button: 0, clientX: 10, clientY: 10 });
    fireEvent.pointerUp(cover, { clientX: 10, clientY: 10 });

    expect(actions.onToggleExpanded).toHaveBeenCalledOnce();

    fireEvent.mouseDown(cover, { button: 0, clientX: 10, clientY: 10 });
    fireEvent.mouseMove(window, { clientX: 50, clientY: 70 });
    fireEvent.mouseUp(window);

    expect(actions.onPositionUpdate).toHaveBeenCalledWith({ x: 50, y: 80 });
    expect(actions.onDragEnd).toHaveBeenCalledOnce();
  });
});
