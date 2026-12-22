// The page's clock, in place of the browser's: the glass reads time from performance.now,
// animation frames, timeouts and event time stamps, so with all four here its motion can be slowed,
// paused and stepped through, by a person or by a test, without a change to the package.
import { moveAnimations, releaseAnimations } from "@/clock/animations";
import {
  painted,
  realClearTimeout,
  realFrame,
  realNow,
  realTimeout,
} from "@/clock/real";

export const FRAME = 1000 / 60;

interface Timer {
  due: number;
  run: () => void;
  real: number;
}

let speed = 1;
let paused = false;
/** The clock's time at `since`, and the browser's then. */
let base = realNow();
let since = realNow();
let lastFrame = base;
let pumping = false;
let ids = 0;
let frames = 0;
/** Asked for, and those of the frame being run (one may cancel another). */
let callbacks = new Map<number, FrameRequestCallback>();
let running = new Map<number, FrameRequestCallback>();
const timers = new Map<number, Timer>();
const listeners = new Set<() => void>();

export const now = () => (paused ? base : base + (realNow() - since) * speed);

const runFrame = (time: number) => {
  if (paused || speed !== 1) {
    moveAnimations(time - lastFrame);
  }
  lastFrame = time;
  running = callbacks;
  callbacks = new Map();
  if (running.size > 0) {
    frames += 1;
  }
  for (const draw of running.values()) {
    draw(time);
  }
};

const pump = () => {
  const slowed = speed !== 1;
  if (pumping || paused || (callbacks.size === 0 && !slowed)) {
    return;
  }
  pumping = true;
  realFrame(() => {
    pumping = false;
    if (!paused) {
      runFrame(now());
    }
    pump();
  });
};

const arm = (id: number, timer: Timer) => {
  realClearTimeout(timer.real);
  if (!paused) {
    timer.real = realTimeout(
      () => {
        timers.delete(id);
        timer.run();
      },
      Math.max(0, (timer.due - now()) / speed)
    );
  }
};

const change = (next: { speed?: number; paused?: boolean }) => {
  base = now();
  since = realNow();
  speed = next.speed ?? speed;
  paused = next.paused ?? paused;
  if (!paused && speed === 1) {
    releaseAnimations();
  } else {
    // What runs already is held where it is.
    moveAnimations(0);
  }
  for (const [id, timer] of timers) {
    arm(id, timer);
  }
  pump();
  for (const listener of listeners) {
    listener();
  }
};

/** One frame of a paused clock. */
const tick = (ms: number) => {
  base += ms;
  const due = [...timers].filter(([, timer]) => timer.due <= base);
  for (const [id, timer] of due.toSorted(([, a], [, b]) => a.due - b.due)) {
    timers.delete(id);
    timer.run();
  }
  runFrame(base);
};

export const clock = {
  setSpeed: (next: number) => {
    change({ speed: next, paused: false });
  },
  pause: () => {
    change({ paused: true });
  },
  play: () => {
    change({ paused: false });
  },
  /** Moves a paused clock on by about this long, a 60th of a second at a time. */
  advance: async (ms: number) => {
    for (let left = Math.round(ms / FRAME); left > 0; left -= 1) {
      tick(FRAME);
      // oxlint-disable-next-line no-await-in-loop -- each frame starts from what the last one left
      await painted();
    }
  },
  /** How many frames something has been drawn on since the page loaded. */
  frames: () => frames,
  /** Whether anything asks for the next frame. */
  busy: () => callbacks.size > 0,
  speed: () => speed,
  paused: () => paused,
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

export const installClock = () => {
  performance.now = now;
  window.requestAnimationFrame = (draw) => {
    ids += 1;
    callbacks.set(ids, draw);
    pump();
    return ids;
  };
  window.cancelAnimationFrame = (id) => {
    callbacks.delete(id);
    running.delete(id);
  };
  const setClockTimeout = (
    handler: (...args: unknown[]) => void,
    delay = 0,
    ...args: unknown[]
  ) => {
    ids += 1;
    const run = () => {
      handler(...args);
    };
    const timer = { due: now() + Math.max(0, delay), run, real: 0 };
    timers.set(ids, timer);
    arm(ids, timer);
    return ids;
  };
  Object.assign(window, { setTimeout: setClockTimeout });
  window.clearTimeout = (id) => {
    if (id !== undefined) {
      realClearTimeout(timers.get(id)?.real);
      timers.delete(id);
    }
  };
  Object.defineProperty(Event.prototype, "timeStamp", { get: now });
};
