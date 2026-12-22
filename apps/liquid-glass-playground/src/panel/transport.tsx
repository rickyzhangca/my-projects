import { useSyncExternalStore } from "react";

import { clock, FRAME } from "@/clock/clock";
import { realNow } from "@/clock/real";
import { Button } from "@/panel/ui";

const SPEEDS = [1, 0.25, 0.1];

/** What the glass is doing now: how often it draws, and how strong an adapting shadow is. */
const wordsOf = (perSecond: number) => {
  let words =
    perSecond > 0 ? `Drawing, ${perSecond} frames a second` : "At rest";
  if (clock.paused() && clock.busy()) {
    words = "Paused, a frame is due";
  }
  const host = [
    ...document.querySelectorAll<HTMLElement>(
      "[data-stage] *, [data-glass-popup]"
    ),
  ].findLast((el) => el.style.getPropertyValue("--glass-cast") !== "");
  return host
    ? `${words}, shadow ×${host.style.getPropertyValue("--glass-cast")}`
    : words;
};

// Written into a field's value, which is no change to the document: an open popup looks where it is
// at every change there, so a line of text would be set off again by the frames it reports.
const report = (field: HTMLInputElement) => {
  let frames = clock.frames();
  let at = realNow();
  // (An interval keeps the browser's time.)
  const timer = setInterval(() => {
    const now = realNow();
    const drawn = clock.frames();
    field.value = wordsOf(Math.round(((drawn - frames) * 1000) / (now - at)));
    frames = drawn;
    at = now;
  }, 500);
  return () => {
    clearInterval(timer);
  };
};

const stateOf = () => (clock.paused() ? "paused" : clock.speed());

const step = (frames: number) => {
  clock.pause();
  void clock.advance(frames * FRAME);
};

/** The page's clock: how fast the motion plays, and a paused one frame by frame. */
export const Transport = () => {
  const state = useSyncExternalStore(clock.subscribe, stateOf);
  const paused = state === "paused";
  return (
    <section aria-label="Clock" className="flex flex-col gap-2">
      <div className="flex gap-1">
        {SPEEDS.map((speed) => (
          <Button
            key={speed}
            on={state === speed}
            onClick={() => {
              clock.setSpeed(speed);
            }}
          >
            {speed}×
          </Button>
        ))}
        <Button
          on={paused}
          className="ms-auto"
          onClick={() => {
            if (paused) {
              clock.play();
            } else {
              clock.pause();
            }
          }}
        >
          Pause
        </Button>
        <Button
          aria-label="One frame on"
          onClick={() => {
            step(1);
          }}
        >
          +1
        </Button>
        <Button
          aria-label="Ten frames on"
          onClick={() => {
            step(10);
          }}
        >
          +10
        </Button>
      </div>
      <input
        ref={report}
        readOnly
        tabIndex={-1}
        aria-label="The glass now"
        defaultValue="At rest"
        className="w-full text-xs tabular-nums opacity-60 outline-none"
      />
    </section>
  );
};
