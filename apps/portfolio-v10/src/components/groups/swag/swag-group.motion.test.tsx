import { act, cleanup, render, screen } from "@testing-library/react";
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

describe(SwagGroup, () => {
  it("ignores late worker relaxation offsets while already expanded", () => {
    const handlers: ((event: MessageEvent) => void)[] = [];
    class FakeWorker {
      onmessage: ((event: MessageEvent) => void) | null = null;
      onerror: (() => void) | null = null;
      postMessage() {
        if (this.onmessage) {
          handlers.push(this.onmessage);
        }
      }
      terminate() {
        // no-op
      }
    }
    vi.stubGlobal("Worker", FakeWorker);
    try {
      const actions = props();
      render(<SwagGroup {...actions} isExpanded={true} />, {
        wrapper: Providers,
      });
      const first = document.querySelector<HTMLElement>(
        '[data-swag-index="0"]'
      );

      expect(first).not.toBeNull();

      const before = first?.style.transform;

      expect(handlers).toHaveLength(1);

      act(() => {
        handlers[0]({
          data: {
            offsets: Array.from({ length: 12 }, () => ({
              dRotate: 3,
              dx: 16,
              dy: 16,
            })),
          },
        } as MessageEvent);
        vi.advanceTimersByTime(500);
      });

      expect(first?.style.transform).toBe(before);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("moves each sticker above and below the bag as it clears the zip", () => {
    const actions = props();
    const { rerender } = render(<SwagGroup {...actions} isExpanded={false} />, {
      wrapper: Providers,
    });
    rerender(<SwagGroup {...actions} isExpanded />);
    const sticker = document.querySelector<HTMLElement>(
      '[data-swag-index="0"]'
    );
    const cover = screen.getByRole("button", {
      name: "Toggle swag collection",
    });
    const coverZ = Number(cover.style.zIndex);

    expect(Number(sticker?.style.zIndex)).toBeLessThan(coverZ);

    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(Number(sticker?.style.zIndex)).toBeGreaterThan(coverZ);

    rerender(<SwagGroup {...actions} isExpanded={false} />);

    expect(Number(sticker?.style.zIndex)).toBeGreaterThan(coverZ);

    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(Number(sticker?.style.zIndex)).toBeLessThan(coverZ);
  });
});
