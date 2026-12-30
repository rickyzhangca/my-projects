import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import {
  fadeDeskStage,
  holdDeskStage,
  offerDeskStage,
  waitForDeskStage,
} from "./desk-stage";

let release: (() => void) | undefined;

afterEach(() => {
  release?.();
  release = undefined;
});

const offer = (isReady = () => true) => {
  const stage = { fade: vi.fn(), hold: vi.fn(), isReady };
  release = offerDeskStage(stage);
  return stage;
};

describe("desk stage", () => {
  it("hands the dimming over to the time machine", () => {
    const { fade, hold } = offer();
    holdDeskStage();
    fadeDeskStage(0.4);

    expect(hold).toHaveBeenCalledOnce();
    expect(fade).toHaveBeenCalledWith(0.4);
  });

  it("is let go only by whoever offered it last", () => {
    const first = offer();
    const releaseFirst = release;
    const second = offer();
    releaseFirst?.();
    holdDeskStage();

    expect(first.hold).not.toHaveBeenCalled();
    expect(second.hold).toHaveBeenCalledOnce();
  });

  it("waits for the way to clear, but not for ever", async () => {
    let isClear = false;
    offer(() => isClear);
    setTimeout(() => {
      isClear = true;
    }, 30);
    await waitForDeskStage(5000);

    expect(isClear).toBe(true);

    release?.();
    offer(() => false);

    await expect(waitForDeskStage(20)).resolves.toBeUndefined();
  });
});
