import { type RefObject, useEffect, useRef } from "react";

const PULL = 11; // rad/s of a critically damped spring: about half a second either way
const STILL = 0.0005;

/**
 * Drives `--part` on an element from 0 to 1 and back as `apart` changes. A spring, so turned round
 * on its way it carries on from where it is, at the speed it has.
 */
export function useParting(ref: RefObject<HTMLElement | null>, apart: boolean) {
  const at = useRef({ x: 0, v: 0 }); // where it is, and its speed a second
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const to = apart ? 1 : 0;
    const set = (x: number, v: number) => {
      at.current = { x, v };
      el.style.setProperty("--part", x.toFixed(4));
    };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      set(to, 0);
      return;
    }
    let last = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const t = Math.min(Math.max(now - last, 0), 50) / 1000;
      last = now;
      const off = at.current.x - to;
      const b = at.current.v + PULL * off;
      const e = Math.exp(-PULL * t);
      const x = (off + b * t) * e;
      const v = (b - PULL * (off + b * t)) * e;
      if (Math.abs(x) < STILL && Math.abs(v) < STILL * PULL) {
        set(to, 0);
        return;
      }
      set(to + x, v);
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [ref, apart]);
}
