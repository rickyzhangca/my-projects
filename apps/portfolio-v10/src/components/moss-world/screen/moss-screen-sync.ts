import { clamp } from "@/lib/math";
import { clampMossCamera, getBaseMossScale } from "@/lib/moss/moss-floor";
import {
  getMossScreenPlacement,
  MOSS_SCREEN_TEXT_PX,
} from "@/lib/moss/moss-screen-layout";

import type { MossWorldRefs } from "../moss-world-refs";

/**
 * Lays the DOM screen layer (title and blurb) over the iPad screen for the
 * current camera and flight pose, as the renderer draws it this frame.
 */
export const syncMossScreenLayer = (
  refs: MossWorldRefs,
  vw: number,
  vh: number,
  reduced: boolean
) => {
  const el = refs.screenRef.current;
  if (!el) {
    return;
  }
  // Without a renderer (the DOM fallback) there is no flight: the screen rests.
  const tr = refs.rendererRef.current ? refs.transitionStateRef.current : null;
  const { scale, x, y } = getMossScreenPlacement(
    refs.currentCameraRef.current,
    vw,
    vh,
    tr && {
      offsetX: reduced ? 0 : (tr.ipadOffsetX ?? 0),
      offsetY: reduced ? 0 : (tr.ipadOffsetY ?? 0),
      scale: tr.ipadScale,
    }
  );
  const transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${scale.toFixed(5)})`;
  if (el.style.transform !== transform) {
    el.style.transform = transform;
  }
};

/**
 * Re-clamps the camera to a resized viewport and re-places the screen layer.
 * The layer's text is set so that at rest it reads at 14px;
 * zooming then magnifies it with the iPad.
 */
export const resizeMossScreenLayer = (
  refs: MossWorldRefs,
  vw: number,
  vh: number,
  reduced: boolean
) => {
  refs.currentCameraRef.current = clampMossCamera(
    refs.currentCameraRef.current,
    vw,
    vh
  );
  const el = refs.screenRef.current;
  if (el) {
    const bodyPx = MOSS_SCREEN_TEXT_PX / getBaseMossScale(vw, vh);
    el.style.setProperty("--moss-body", `${bodyPx.toFixed(3)}px`);
  }
  syncMossScreenLayer(refs, vw, vh, reduced);
};

/**
 * The strip's line while the pictures page from one project to the next: the
 * old line fades out over the first half of the way and the new one fades in
 * over the second, so the words always belong to the picture that fills the
 * screen. They stay in place: words that slide are tiring to read.
 */
export const getMossStrip = (
  [shown, from]: readonly [number, number],
  mix: number
) => {
  if (shown === from || mix >= 1) {
    return { index: shown, opacity: 1 };
  }
  const leaving = mix < 0.5;
  // 0 where a line rests, 1 where the two change over.
  const away = 2 * (leaving ? mix : 1 - mix);
  const fade = clamp(away / 0.85, 0, 1);
  return {
    index: leaving ? from : shown,
    opacity: 1 - fade * fade * (3 - 2 * fade),
  };
};

/** Pages the strip with the pictures; `show` names its project anew. */
export const syncMossStrip = (
  refs: MossWorldRefs,
  show: (index: number) => void
) => {
  const projects = refs.screenProjectsRef.current;
  if (!projects) {
    return;
  }
  const strip = getMossStrip(projects, refs.slideMixRef.current);
  if (refs.stripIndexRef.current !== strip.index) {
    refs.stripIndexRef.current = strip.index;
    show(strip.index);
  }
  const el = refs.stripRef.current;
  if (!el) {
    return;
  }
  const opacity = strip.opacity === 1 ? "" : strip.opacity.toFixed(3);
  if (el.style.opacity !== opacity) {
    el.style.opacity = opacity;
  }
};
