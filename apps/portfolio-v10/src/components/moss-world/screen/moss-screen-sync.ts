import { clampMossCamera, getBaseMossScale } from "@/lib/moss/moss-floor";
import {
  getMossTurnMatrix,
  isMossScreenFacing,
} from "@/lib/moss/moss-ipad-plane";
import { isMossTurned } from "@/lib/moss/moss-ipad-turn";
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
  const place = getMossScreenPlacement(
    refs.currentCameraRef.current,
    vw,
    vh,
    tr && {
      offsetX: reduced ? 0 : (tr.ipadOffsetX ?? 0),
      offsetY: reduced ? 0 : (tr.ipadOffsetY ?? 0),
      scale: tr.ipadScale,
    }
  );
  const { scale, x, y } = place;
  const turn = refs.turnRef.current;
  const transform = isMossTurned(turn)
    ? getMossTurnMatrix(place, turn.rotation)
    : `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${scale.toFixed(5)})`;
  if (el.style.transform !== transform) {
    el.style.transform = transform;
    el.style.visibility = isMossScreenFacing(turn.rotation) ? "" : "hidden";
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
 * The project the strip names while the pictures page from one to the next:
 * the one that fills more of the screen.
 */
export const getMossStrip = (
  [shown, from]: readonly [number, number],
  mix: number
) => (mix < 0.5 ? from : shown);

/** Turns the strip with the pictures; `show` names its project anew. */
export const syncMossStrip = (
  refs: MossWorldRefs,
  show: (index: number) => void
) => {
  const projects = refs.screenProjectsRef.current;
  if (!projects) {
    return;
  }
  const index = getMossStrip(projects, refs.slideMixRef.current);
  if (refs.stripIndexRef.current !== index) {
    refs.stripIndexRef.current = index;
    show(index);
  }
};
