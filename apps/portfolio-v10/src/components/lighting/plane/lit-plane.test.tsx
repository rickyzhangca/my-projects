import { act, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vite-plus/test";

import { REST_LOCAL_POSE } from "@/lib/plane/plane-flight";

import { frame, PAUSE_MS, settle } from "../surface/lit-surface-test-helpers";
import { LitPaperPlane } from "./lit-plane";

const mocks = vi.hoisted(() => ({ attachPaperPlane: vi.fn() }));
vi.mock("./plane-renderer", () => mocks);
vi.mock(
  "../lamp/desk-lamp",
  async () => (await import("../surface/lit-surface-test-lamp")).deskLampMock
);

afterEach(() => {
  vi.restoreAllMocks();
});

it("keeps the active lit model until the requested bake is ready and ignores stale choices", async () => {
  let resolveBake: (() => void) | undefined;
  const pendingBake = new Promise<void>((resolve) => {
    resolveBake = resolve;
  });
  const surface = {
    destroy: vi.fn(),
    prepareVariant: vi.fn((variant: string) =>
      variant === "basic-dart" ? pendingBake : Promise.resolve()
    ),
    render: vi.fn(),
  };
  mocks.attachPaperPlane.mockResolvedValue(surface);
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(100);
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(100);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
    DOMRect.fromRect({ height: 100, width: 100 })
  );
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  vi.spyOn(reducedMotion, "matches", "get").mockReturnValue(true);
  vi.spyOn(window, "matchMedia").mockReturnValue(reducedMotion);

  const props = {
    interactionRef: {
      current: {
        away: false,
        hovered: false,
        livePose: REST_LOCAL_POSE,
        pressedPose: null,
        takeoffPose: null,
      },
    },
    onReady: vi.fn(),
    wakeSignal: 0,
  };
  const { rerender } = render(<LitPaperPlane {...props} variant="arrowhead" />);
  await settle();

  expect(mocks.attachPaperPlane).toHaveBeenCalledWith(
    expect.any(HTMLCanvasElement),
    "arrowhead",
    expect.any(AbortSignal),
    expect.any(HTMLCanvasElement)
  );

  await frame({ x: 50, y: 50 }, PAUSE_MS);

  expect(surface.prepareVariant).not.toHaveBeenCalled();
  expect(surface.render).toHaveBeenLastCalledWith(
    expect.objectContaining({ variant: "arrowhead" })
  );

  rerender(<LitPaperPlane {...props} variant="basic-dart" />);

  expect(surface.prepareVariant).toHaveBeenLastCalledWith("basic-dart");

  await frame({ x: 50, y: 50 }, 2 * PAUSE_MS);

  expect(surface.render).toHaveBeenLastCalledWith(
    expect.objectContaining({ variant: "arrowhead" })
  );

  rerender(<LitPaperPlane {...props} variant="arrowhead" />);
  await act(async () => {
    resolveBake?.();
    await Promise.resolve();
  });
  await frame({ x: 50, y: 50 }, 3 * PAUSE_MS);

  expect(surface.render).toHaveBeenLastCalledWith(
    expect.objectContaining({ variant: "arrowhead" })
  );

  rerender(<LitPaperPlane {...props} variant="basic-dart" />);
  await act(() => pendingBake);
  await frame({ x: 50, y: 50 }, 4 * PAUSE_MS);

  expect(surface.render).toHaveBeenLastCalledWith(
    expect.objectContaining({ variant: "basic-dart" })
  );
});
