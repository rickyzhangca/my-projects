import { type RefObject, useCallback } from "react";

import type { MossWorldRefs } from "../moss-world-refs";

interface DockGlassOptions {
  measureGlassLenses: () => void;
  refs: MossWorldRefs;
  tickRef: RefObject<(now: number) => void>;
  wakeLoop: () => void;
}

const drawDockGlass = (
  { measureGlassLenses, refs, tickRef, wakeLoop }: DockGlassOptions,
  now: number
) => {
  measureGlassLenses();
  if (refs.closingRef.current) {
    return;
  }
  if (refs.rafIdRef.current !== null) {
    cancelAnimationFrame(refs.rafIdRef.current);
    refs.rafIdRef.current = null;
  }
  if (refs.lastFrameMsRef.current === now) {
    // Drawn already: asking again puts the next one after the dock's.
    wakeLoop();
    return;
  }
  refs.ambientDeadlineRef.current = null;
  tickRef.current(now);
};

/**
 * Draws the glass in the very frame that lays the dock out. The dock and the
 * world each ask for their own frames, and a world drawn before the dock had
 * moved left the icons hanging off a pane one frame behind them.
 */
export const useMossDockGlass = ({
  measureGlassLenses,
  refs,
  tickRef,
  wakeLoop,
}: DockGlassOptions) =>
  useCallback(
    (now: number) =>
      drawDockGlass({ measureGlassLenses, refs, tickRef, wakeLoop }, now),
    [measureGlassLenses, refs, tickRef, wakeLoop]
  );
