import { act, waitFor } from "@testing-library/react";
import { expect, vi } from "vite-plus/test";

import type { TimecarCardContent } from "@/cards/registry";

import { FluxCharge } from "./flux-charge";

/** Shared fixtures for the TimecarCard tests. */

export const PIXEL = "data:image/gif;base64,R0lGODlhAQABAAAAACw=";
export const content: TimecarCardContent = {
  image: PIXEL,
  image2x: PIXEL,
  normalMap: PIXEL,
  prtMap: PIXEL,
  surfaceMap: PIXEL,
};

/** Drives the flux charge frame by frame, with images and 2D canvases stubbed. */
export const mockFluxFrames = () => {
  expect(FluxCharge).toBeDefined();
  let frameCallback: FrameRequestCallback | undefined;
  vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation(
    (callback) => {
      frameCallback = callback;
      return 1;
    }
  );
  vi.spyOn(globalThis, "cancelAnimationFrame").mockImplementation(
    () => undefined
  );
  vi.spyOn(window, "matchMedia").mockReturnValue({
    addEventListener: vi.fn(),
    addListener: vi.fn(),
    dispatchEvent: vi.fn(),
    matches: false,
    media: "",
    onchange: null,
    removeEventListener: vi.fn(),
    removeListener: vi.fn(),
  });
  vi.spyOn(HTMLImageElement.prototype, "src", "set").mockImplementation(
    () => undefined
  );
  vi.spyOn(HTMLImageElement.prototype, "decode").mockRejectedValue(
    new Error("offline test")
  );
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue(PIXEL);
  const gradient = { addColorStop: vi.fn() };
  const context2d = new Proxy(
    {
      createImageData: (w: number, h: number) => ({
        data: new Uint8ClampedArray(w * h * 4),
      }),
      createLinearGradient: () => gradient,
      createRadialGradient: () => gradient,
      getImageData: (_x: number, _y: number, w: number, h: number) => ({
        data: new Uint8ClampedArray(w * h * 4),
      }),
    },
    {
      get: (target, prop) =>
        prop in target ? target[prop as keyof typeof target] : vi.fn(),
      set: () => true,
    }
  );
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(((
    kind: string
  ) =>
    kind === "2d"
      ? (context2d as unknown as CanvasRenderingContext2D)
      : null) as typeof HTMLCanvasElement.prototype.getContext);

  return {
    advance: (now: number) => act(() => frameCallback?.(now)),
    ready: () => waitFor(() => expect(frameCallback).toBeDefined()),
  };
};
