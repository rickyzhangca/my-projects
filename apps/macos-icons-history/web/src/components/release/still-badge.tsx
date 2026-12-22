import { useEffect, useRef } from "react";

import {
  getGlassEngine,
  type GlassLens,
  type GlassView,
  rgbCss,
  surfaceColorOf,
} from "@/components/liquid-glass/engine";
import { GlassStyles } from "@/components/liquid-glass/glass-layer";

// GlassBadge's lens under a word that stands still (on the glass, not in it: the rim bent the
// letters' tails into specks along its edge). GlassBadge itself always scrolls its text and
// draws on every frame; a release's page has over a hundred of these, so each is drawn once, when
// it first comes into view, and leaves the engine: the picture stays on its canvas for free.
const UNITS = 80; // the badge's height in the lens's own units, as in GlassBadge
const OPTICS = (UNITS * 1.35) / 120;
const PAD_X = 6;
const PAD_TOP = 8;

const lensOf = (host: HTMLElement): GlassLens | null => {
  const engine = getGlassEngine();
  const w = host.offsetWidth,
    h = host.offsetHeight;
  if (!engine || !w || !h) return null;
  // The host's own colour, which is taken off it once its glass is drawn.
  delete host.dataset.glassReady;
  const { backgroundColor } = getComputedStyle(host);
  const [r, g, b] = engine.resolveColor(backgroundColor);
  const [sr, sg, sb] = engine.resolveColor(surfaceColorOf(host.parentElement));
  const width = w + 2 * PAD_X,
    height = h + PAD_TOP + Math.round(h * 0.9 + 6);
  const box = host.getBoundingClientRect();
  return {
    left: -PAD_X,
    top: -PAD_TOP,
    width,
    height,
    unit: h / UNITS,
    cx: PAD_X + w / 2,
    cy: PAD_TOP + h / 2,
    hx: w / 2,
    hy: h / 2,
    radius: 999,
    bodyX: 0,
    bevel: UNITS * 0.42,
    shadow: 0.1,
    shadowSoftness: 30 * OPTICS,
    shadowOffset: 12 * OPTICS,
    strength: 1,
    color: [sr, sg, sb],
    surface: [sr, sg, sb],
    edgeClear: 0,
    refraction: {
      paint: (back) => {
        back.fillStyle = rgbCss([r, g, b]);
        back.fillRect(0, 0, width, height);
      },
      refract: 22 * OPTICS,
      magnify: 0.1,
      dispersion: 0.12,
      blurCenter: 0,
      blurEdge: 2.2,
      frost: 0,
    },
    cursorLight: false,
    screenX: box.left + w / 2,
    screenY: box.top + h / 2,
  };
};

/** A small glass badge with one still word. Coloured with `bg-*` and `text-*`. */
export function StillBadge({
  children,
  className = "",
}: {
  children: string;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const host = canvas?.parentElement;
    const ctx = canvas?.getContext("2d");
    const engine = getGlassEngine();
    if (!canvas || !host || !ctx || !engine) return;
    const view: GlassView = {
      canvas,
      ctx,
      dirty: true,
      visible: true,
      step: () => false,
      lens: () => lensOf(host),
      drawn: () => {
        host.dataset.glassReady = "";
        queueMicrotask(() => engine.remove(view)); // (not amid the engine's own round of them)
      },
      lost: () => {
        delete host.dataset.glassReady;
      },
    };
    const draw = () => {
      view.dirty = true;
      engine.add(view);
      engine.wake();
    };
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      draw();
    });
    seen.observe(host);
    // Drawn again only for a screen of another density, or a zoom.
    let density = devicePixelRatio;
    const resized = () => {
      if (devicePixelRatio === density) return;
      density = devicePixelRatio;
      if (host.dataset.glassReady !== undefined) draw();
    };
    addEventListener("resize", resized);
    return () => {
      removeEventListener("resize", resized);
      seen.disconnect();
      engine.remove(view);
      delete host.dataset.glassReady;
    };
  }, []);
  return (
    <span
      data-glass-host=""
      className={`pointer-events-none inline-flex h-[18px] items-center justify-center rounded-full px-2 text-[10px] leading-none font-semibold ${className}`}
    >
      <GlassStyles />
      <canvas
        ref={ref}
        aria-hidden
        className="pointer-events-none absolute size-0 max-w-none"
      />
      <span className="relative">{children}</span>
    </span>
  );
}
