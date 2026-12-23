interface ChargeLoopOptions {
  isDisposed: () => boolean;
  requestOutline: () => void;
  resize: () => void;
  run: (now: number, dt: number) => boolean;
}

export const createChargeLoop = ({
  isDisposed,
  requestOutline,
  resize,
  run,
}: ChargeLoopOptions) => {
  let frame = 0;
  let last = 0;
  const tick = (now: number) => {
    frame = 0;
    if (isDisposed()) {
      return;
    }
    // The first frame's own time can lie before the start it was asked at.
    const dt = Math.min(0.05, Math.max(0, now - last) / 1000);
    last = now;
    // No time has gone by in that one: nothing it finds at rest is so yet.
    if (run(now, dt) || dt === 0) {
      frame = requestAnimationFrame(tick);
    }
  };
  return {
    cancel: () => {
      cancelAnimationFrame(frame);
      frame = 0;
    },
    start: () => {
      requestOutline();
      if (frame || isDisposed()) {
        return;
      }
      resize();
      last = performance.now();
      frame = requestAnimationFrame(tick);
    },
  };
};
