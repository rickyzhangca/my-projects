import { act } from "@testing-library/react";
import { vi } from "vite-plus/test";

import type {
  MossRenderer,
  MossRenderFrameState,
} from "./renderer/moss-renderer";

export const mockFrameClock = () => {
  let now = 0;
  let id = 0;
  const pending = new Map<number, FrameRequestCallback>();
  vi.spyOn(performance, "now").mockImplementation(() => now);
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
    id += 1;
    pending.set(id, callback);
    return id;
  });
  vi.spyOn(window, "cancelAnimationFrame").mockImplementation((key) => {
    pending.delete(key);
  });
  return (ms: number) => {
    now = ms;
    const callbacks = [...pending.values()];
    pending.clear();
    act(() => {
      for (const callback of callbacks) {
        callback(now);
      }
    });
  };
};

export const createMockRenderer = (
  overrides: Partial<MossRenderer> = {}
): MossRenderer => ({
  animated: true,
  canvas: document.createElement("canvas"),
  captureFrameBitmap: vi.fn().mockResolvedValue(null),
  destroy: vi.fn(),
  hitTestScreen: vi.fn(() => null),
  render: vi.fn(),
  resize: vi.fn(),
  setActiveMedia: vi.fn(),
  ...overrides,
});

export const mockAnimatedRenderer = (
  createMossRendererMock: ReturnType<typeof vi.fn>
) => {
  const draw = vi.fn<(state: MossRenderFrameState) => void>();
  const renderer = createMockRenderer({ render: draw });
  createMossRendererMock.mockResolvedValue(renderer);
  return { draw, renderer };
};

export const preferReducedMotion = () => {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query) =>
      ({
        addEventListener: vi.fn(),
        addListener: vi.fn(),
        dispatchEvent: vi.fn(),
        matches: query.includes("prefers-reduced-motion"),
        media: query,
        onchange: null,
        removeEventListener: vi.fn(),
        removeListener: vi.fn(),
      }) as unknown as MediaQueryList
  );
};
