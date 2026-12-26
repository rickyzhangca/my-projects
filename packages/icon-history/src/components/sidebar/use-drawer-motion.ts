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

/** Takes the shape of a moving drawer off it: as large as its classes say, and nothing cut. */
const unshape = (...els: HTMLElement[]) => {
  for (const { firstElementChild, style } of els) {
    for (const name of [
      "translate",
      "width",
      "height",
      "border-radius",
      "corner-shape",
      "clip-path",
    ])
      style.removeProperty(name);
    if (firstElementChild instanceof HTMLElement)
      firstElementChild.style.translate = "";
  }
};

const settled = (s: Spring, to: number) =>
  Math.abs(s.x - to) < 0.0008 && Math.abs(s.v) < 0.02;

export function useDrawerMotion(narrow: boolean, open: boolean) {
  const panel = useRef<HTMLElement>(null);
  const column = useRef<HTMLDivElement>(null);
  const plate = useRef<HTMLDivElement>(null);
  const scrim = useRef<HTMLDivElement>(null);
  const filled = useRef(false);
  const across = useRef<Spring>({ x: 0, v: 0 });
  const down = useRef<Spring>({ x: 0, v: 0 });

  useLayoutEffect(() => {
    const box = panel.current;
    const inner = column.current;
    const glass = plate.current;
    const shade = scrim.current;
    // Beside the page (a wide screen) it is an ordinary column.
    if (!narrow || !box || !inner || !glass || !shade) return;
    const to = open ? 1 : 0;
    const springs = open ? OPEN : CLOSE;
    const [w, h] = [across.current, down.current];

    const draw = () => {
      const { offsetWidth: W, offsetHeight: H } = inner;
      const inset = box.offsetLeft;
      const fills = inset === 0;
      if (fills !== filled.current) unshape(box, glass); // the window was resized meanwhile
      filled.current = fills;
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
      glass.style.opacity = `${smooth(0, 0.12, w.x)}`;
      inner.style.opacity = `${smooth(0.35, 0.85, out)}`;
      shade.style.opacity = `${clamp(out)}`;
      // Filling the screen, the two are windows that grow over what stays still in them, which is so
      // drawn only once. Drawn or masked anew on every frame (as by `clip-path`), a screen of it
      // came late on a slow phone, its lower half last: that flickered.
      if (fills) {
        for (const el of [box, glass]) {
          el.style.translate = `${at}px ${top}px`;
          el.style.width = `${width}px`;
          el.style.height = `${height}px`;
          el.style.borderRadius = `${r}px`;
          const still = el.firstElementChild as HTMLElement;
          still.style.translate = `${-at}px ${-top}px`;
        }
        return;
      }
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
      box.style.clipPath = `inset(${top}px ${W - at - width}px ${H - top - height}px ${at}px round ${r}px)`;
    };
    const rest = () => {
      Object.assign(w, { x: to, v: 0 });
      Object.assign(h, { x: to, v: 0 });
      draw();
      // Its size follows the window again, and the fields' glass may swell past its edge. (Shut, it
      // stays cut: glass in view is drawn, hidden or not, and would show the page behind it.)
      if (open) unshape(box, glass);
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
    unshape(box);
    box.style.visibility = "";
    if (column.current) column.current.style.opacity = "";
  }, [narrow]);

  return { column, panel, plate, scrim };
}
