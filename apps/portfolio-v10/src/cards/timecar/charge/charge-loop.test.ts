import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { createChargeLoop } from "./charge-loop";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const stubFrames = () => {
  const waiting: FrameRequestCallback[] = [];
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) =>
    waiting.push(callback)
  );
  return { next: (now: number) => waiting.shift()?.(now), waiting };
};

describe("charge loop", () => {
  it("runs on past a first frame older than its start", () => {
    const { next, waiting } = stubFrames();
    vi.spyOn(performance, "now").mockReturnValue(1000);
    const run = vi.fn((_now: number, _dt: number) => false);
    createChargeLoop({
      isDisposed: () => false,
      requestOutline: vi.fn(),
      resize: vi.fn(),
      run,
    }).start();
    next(995);

    expect(run).toHaveBeenLastCalledWith(995, 0);
    expect(waiting).toHaveLength(1);

    next(1011);

    expect(run.mock.lastCall?.[1]).toBeCloseTo(0.016);
    expect(waiting).toHaveLength(0);
  });
});
