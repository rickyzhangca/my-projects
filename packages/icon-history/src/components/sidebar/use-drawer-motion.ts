import {
  clamp,
  lerp,
  smooth,
  getGlassEngine,
  type Spring,
  stepSpring,
} from "@my-projects/liquid-glass/engine";
import { fitCorner } from "@my-projects/liquid-glass/glass-corner";
import { useLayoutEffect, useRef } from "react";

// The drawer's way out of the glass button it is opened by, and back into it, on the glass's own
// kind of springs, so it can be turned round half way without a jump. Its plate (the frosted
// surface) grows from the button's circle, across faster than down and a little past its place;
// the content is clipped to the same shape and comes in once there is room for it; the scrim
// darkens in step.
const OPEN = {
  across: { omega: 21, zeta: 0.74 },
  down: { omega: 18, zeta: 1 },
};
const CLOSE = {
  across: { omega: 24, zeta: 1 },
  down: { omega: 28, zeta: 1 },
};
/** The button it comes out of, in the window, px. */
const BUTTON = { at: 12, size: 40 };
/** The drawer's corners, px. Where it fills the screen it loses them as it arrives. */
const RADIUS = 26;
/** The curve of `rounded-smooth-*` (index.css), where the browser has it: k, and × the radius. */
const SMOOTH = CSS.supports("corner-shape: superellipse(1.72)")
  ? { curve: 1.72, reach: 1.54 }
  : { curve: 1, reach: 1 };
/** The longest step, s: the first frame is a long one, and would skip the start. */
const STEP = 1 / 40;

/**
 * Holds every glass on the page as it is while the drawer moves: each new picture of one is a walk
 * of the page and a wait for the GPU, on the frames that have the least time for it. What changed
 * meanwhile is drawn once, when it has come to rest.
 */
const holdGlass = (held: boolean) => {
  const { dataset } = document.documentElement;
  if (held) dataset.glassStill = "";
  else if (dataset.glassStill !== undefined) {
    delete dataset.glassStill;
    getGlassEngine()?.wake();
  }
};

const settled = (s: Spring, to: number) =>
  Math.abs(s.x - to) < 0.0008 && Math.abs(s.v) < 0.02;

export function useDrawerMotion(narrow: boolean, open: boolean) {
  const panel = useRef<HTMLElement>(null);
  const plate = useRef<HTMLDivElement>(null);
  const scrim = useRef<HTMLDivElement>(null);
  const across = useRef<Spring>({ x: 0, v: 0 });
  const down = useRef<Spring>({ x: 0, v: 0 });

  useLayoutEffect(() => {
    const box = panel.current;
    const glass = plate.current;
    const shade = scrim.current;
    // Beside the page (a wide screen) it is an ordinary column.
    if (!narrow || !box || !glass || !shade) return;
    const to = open ? 1 : 0;
    const springs = open ? OPEN : CLOSE;
    const [w, h] = [across.current, down.current];

    const draw = () => {
      const { offsetWidth: W, offsetHeight: H } = box;
      const inset = box.offsetLeft;
      const fills = inset === 0;
      const at = (BUTTON.at - inset) * (1 - clamp(w.x));
      const top = (BUTTON.at - inset) * (1 - clamp(h.x));
      const reach = fills ? clamp(w.x) : w.x; // no room to go past its place
      const width = Math.max(0, lerp(BUTTON.size, W, reach));
      const height = Math.max(0, lerp(BUTTON.size, H, clamp(h.x)));
      const corner = lerp(BUTTON.size / 2, RADIUS, clamp(w.x));
      const r = fills ? corner * (1 - smooth(0.85, 1, h.x)) : corner;
      const out = Math.min(w.x, h.x);
      const hidden = to === 0 && out <= 0;
      for (const el of [box, glass, shade])
        el.style.visibility = hidden ? "hidden" : "visible";
      glass.style.translate = `${at}px ${top}px`;
      glass.style.width = `${width}px`;
      glass.style.height = `${height}px`;
      // (Its content is clipped to the circle as round: `clip-path` has no other corner.)
      const { radius, curve } = fitCorner(
        r * SMOOTH.reach,
        SMOOTH.curve,
        Math.min(width, height) / 2
      );
      glass.style.borderRadius = `${radius}px`;
      if (SMOOTH.curve > 1)
        glass.style.setProperty("corner-shape", `superellipse(${curve})`);
      // Filling the screen it has no edge to draw.
      glass.style.boxShadow = fills && h.x >= 1 ? "none" : "";
      glass.style.opacity = `${smooth(0, 0.12, w.x)}`;
      box.style.clipPath = `inset(${top}px ${W - at - width}px ${H - top - height}px ${at}px round ${r}px)`;
      box.style.opacity = `${smooth(0.35, 0.85, out)}`;
      shade.style.opacity = `${clamp(out)}`;
    };
    const rest = () => {
      Object.assign(w, { x: to, v: 0 });
      Object.assign(h, { x: to, v: 0 });
      draw();
      // Its height follows the window again, and the fields' glass may swell past its edge.
      if (!open) return;
      glass.style.width = "";
      glass.style.height = "";
      glass.style.borderRadius = "";
      glass.style.removeProperty("corner-shape");
      box.style.clipPath = "";
    };

    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      rest();
      return;
    }
    let last = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const dt = clamp((now - last) / 1000, 0, STEP);
      last = now;
      stepSpring(w, to, springs.across, dt);
      stepSpring(h, to, springs.down, dt);
      if (settled(w, to) && settled(h, to)) {
        rest();
        holdGlass(false);
        return;
      }
      draw();
      frame = requestAnimationFrame(tick);
    };
    if (settled(w, to) && settled(h, to)) rest();
    else {
      holdGlass(true);
      draw();
      frame = requestAnimationFrame(tick);
    }
    return () => {
      cancelAnimationFrame(frame);
      holdGlass(false);
    };
  }, [narrow, open]);

  // Back beside the page, nothing of the drawer's shape stays on the column.
  useLayoutEffect(() => {
    const box = panel.current;
    if (narrow || !box) return;
    Object.assign(box.style, { visibility: "", clipPath: "", opacity: "" });
  }, [narrow]);

  return { panel, plate, scrim };
}
