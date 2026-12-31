import { isOnMossIpadBody, viewportToWorld } from "@/lib/moss/moss-floor";
import {
  isMossScreenFacing,
  unturnMossPoint,
} from "@/lib/moss/moss-ipad-plane";
import { grabMossTurn, pullMossTurn } from "@/lib/moss/moss-ipad-turn";

import { getViewportSize } from "./moss-world-environment";
import type { MossWorldRefs } from "./moss-world-refs";
import {
  beginMossSwipe,
  endMossSwipe,
  moveMossSwipe,
} from "./moss-world-swipe";

/**
 * A press on the iPad's body, around its screen, takes hold of it. Without
 * WebGPU there is no body to turn, and in flight it follows the camera.
 */
export const beginMossTurn = (refs: MossWorldRefs, x: number, y: number) => {
  if (!refs.rendererRef.current || refs.transitionPhaseRef.current !== "open") {
    return;
  }
  const { height, width } = getViewportSize();
  const camera = refs.currentCameraRef.current;
  const turn = refs.turnRef.current;
  const world = viewportToWorld(x, y, camera, width, height);
  const point = unturnMossPoint(world, turn.rotation);
  if (isOnMossIpadBody(point.x, point.y, isMossScreenFacing(turn.rotation))) {
    grabMossTurn(turn);
  }
};

/** One finger or the mouse turns the iPad it holds, or pages the projects. */
export const moveMossDrag = (refs: MossWorldRefs, dx: number, dy: number) => {
  const turn = refs.turnRef.current;
  if (turn.active) {
    pullMossTurn(turn, dx, dy);
    return;
  }
  // Sideways drags page the projects; the camera itself never pans.
  if (!refs.swipeRef.current.active) {
    beginMossSwipe(refs);
  }
  moveMossSwipe(refs, dx);
};

export const endMossDrag = (
  refs: MossWorldRefs,
  commit: (index: number, step: number) => void,
  wake: () => void
) => {
  if (refs.turnRef.current.active) {
    refs.turnRef.current.active = false;
    wake();
  }
  endMossSwipe(refs, commit, wake);
};
