import type { PaperPlaneSurface } from "@/components/lighting/plane/plane-renderer";
import { hideSkyPlane, mossTrip, skyPlane } from "@/lib/moss/moss-trip";
import {
  PLANE_WIDTH,
  type PaperPlaneVariant,
} from "@/lib/origami/origami-plane";
import type { ViewportSize } from "@/lib/plane/plane-flight";
import { toScreen } from "@/lib/plane/plane-flight-path";

import { getPlaneCover, getSeenPlane } from "./plane-flight-cover";
import type { createFlightDirector } from "./plane-flight-director";
import {
  applyDomFallback,
  hideDomFallback,
  measureDomFlightStart,
} from "./plane-flight-overlay-dom";
import {
  getFlightDensity,
  getLightKey,
  renderGpuFrame,
} from "./plane-flight-overlay-gpu";
import type { FlightStep } from "./plane-flight-overlay-types";
import { createFlightView } from "./plane-flight-view";

interface FlightRunOptions {
  canvas: HTMLCanvasElement | null;
  director: ReturnType<typeof createFlightDirector>;
  getPlane: () => HTMLDivElement | null;
  /** What the flight is drawn in, over the whole viewport. */
  getRoot: () => HTMLElement | null;
  getShadow: () => HTMLDivElement | null;
  onAttached: () => void;
  onComplete: (landed: boolean) => void;
  origin: HTMLElement | null;
  scale: number;
  useGpu: boolean;
  variant: PaperPlaneVariant;
}

/** Tells Moss World where to lay the plane's shadow on its cloud. */
const publishSkyPlane = (
  { pose, skyLight }: FlightStep,
  scale: number,
  viewport: ViewportSize
) => {
  const { mag, x, y } = toScreen(pose, viewport);
  skyPlane.heading = pose.yaw;
  skyPlane.length = PLANE_WIDTH * scale * (pose.size ?? 1) * mag;
  skyPlane.shade = skyLight;
  skyPlane.x = x;
  skyPlane.y = y;
};

/** Draws a flight frame by frame until it is over; returns how to stop it. */
export const runPlaneFlight = ({
  canvas,
  director,
  getPlane,
  getRoot,
  getShadow,
  onAttached,
  onComplete,
  origin,
  scale,
  useGpu,
  variant,
}: FlightRunOptions) => {
  const abort = new AbortController();
  const view = canvas ? createFlightView(canvas) : null;
  let surface: PaperPlaneSurface | null = null;
  let gpuFailed = !useGpu;
  let domStart: ReturnType<typeof measureDomFlightStart> = null;
  let startMs: number | null = null;
  let rafId = 0;
  let lastClip = "";

  const drawFrame = (now: number, inSky = false) => {
    if (!(surface || gpuFailed)) {
      rafId = requestAnimationFrame((at) => drawFrame(at));
      return;
    }
    if (startMs === null) {
      startMs = now;
      domStart = useGpu ? null : measureDomFlightStart(origin);
    }
    const viewport = {
      height: Math.max(1, window.innerHeight),
      width: Math.max(1, window.innerWidth),
    };
    const flown = director.step(now, viewport);
    publishSkyPlane(flown, scale, viewport);
    const { clip, isCovered } = getPlaneCover(
      getSeenPlane(flown.pose, scale, viewport),
      viewport
    );
    // The sky takes the plane over in a frame of its own, which this is part
    // of, so the canvas goes as the sky's drawing of it comes.
    const target =
      inSky && mossTrip.type > 0 && surface ? skyPlane.target : null;
    const isSkys = target !== null;
    if (!isSkys && clip !== lastClip) {
      getRoot()?.style.setProperty("clip-path", clip || null);
      lastClip = clip;
    }
    const plane = getPlane();
    const shadow = getShadow();
    if (surface && view && !gpuFailed) {
      canvas?.style.setProperty(
        "visibility",
        isCovered || isSkys ? "hidden" : null
      );
      const box = isCovered ? null : view.fit(flown, scale, viewport);
      if (box && view.needsDrawing(flown, getLightKey(viewport), isSkys)) {
        renderGpuFrame(surface, {
          element: origin,
          flown,
          scale,
          target: target ?? undefined,
          variant,
          view: box,
          viewport,
        });
      }
      skyPlane.image =
        box && target
          ? {
              density: getFlightDensity(box.width, target),
              size: box.width,
              x: box.x,
              y: box.y,
            }
          : null;
      hideDomFallback(plane, shadow);
    } else {
      applyDomFallback(
        flown.pose,
        scale,
        plane,
        shadow,
        domStart,
        now - startMs
      );
    }
    onAttached();
    if (flown.done) {
      hideSkyPlane();
      onComplete(flown.landed);
      return;
    }
    if (mossTrip.type > 0) {
      skyPlane.step = (at) => drawFrame(at, true);
      return;
    }
    rafId = requestAnimationFrame((at) => drawFrame(at));
  };

  if (useGpu && canvas) {
    import("@/components/lighting/plane/plane-renderer")
      .then(({ attachPaperPlane }) =>
        attachPaperPlane(canvas, variant, abort.signal)
      )
      .then((attached) => {
        if (abort.signal.aborted) {
          attached.destroy();
          return;
        }
        surface = attached;
        cancelAnimationFrame(rafId);
        drawFrame(performance.now());
      })
      .catch(() => {
        gpuFailed = true;
      });
  }
  rafId = requestAnimationFrame((at) => drawFrame(at));

  return () => {
    abort.abort();
    cancelAnimationFrame(rafId);
    surface?.destroy();
    hideSkyPlane();
  };
};
