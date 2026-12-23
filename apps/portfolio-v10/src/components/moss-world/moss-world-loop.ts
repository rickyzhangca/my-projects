import {
  type Dispatch,
  type SetStateAction,
  useCallback,
  useEffect,
  useRef,
} from "react";

import { clamp } from "@/lib/math";

import { useMossDockGlass } from "./dock/moss-dock-glass";
import { resetDeskWindowStyle as resetDeskStyle } from "./moss-flight-style";
import { syncMossTrip } from "./moss-trip-sync";
import {
  getViewportSize,
  prefersReducedMotion,
} from "./moss-world-environment";
import { advanceMossFlight } from "./moss-world-flight";
import { advanceMossMotion, isMossSettled } from "./moss-world-motion";
import type { MossWorldRefs } from "./moss-world-refs";
import { AMBIENT_FRAME_MS } from "./renderer/moss-cloud-cadence";
import type { MossRenderFrameState } from "./renderer/moss-renderer-types";
import { useMossScreenPlace } from "./screen/moss-screen-place";
import { syncMossScreenLayer, syncMossStrip } from "./screen/moss-screen-sync";

/** How long before a settled frame is due the loop asks for it. */
const WAKE_EARLY_MS = 12;

interface LoopOptions {
  deskHidden: boolean;
  getFrameState: (includeLenses?: boolean) => MossRenderFrameState;
  measureGlassLenses: () => void;
  night: boolean;
  refs: MossWorldRefs;
  setHudShown: Dispatch<SetStateAction<boolean>>;
  setStripIndex: Dispatch<SetStateAction<number | null>>;
  syncVideoPlayback: () => boolean;
}

export const useMossLoop = ({
  deskHidden,
  getFrameState,
  measureGlassLenses,
  night,
  refs,
  setHudShown,
  setStripIndex,
  syncVideoPlayback,
}: LoopOptions) => {
  const captureForSweep = useCallback(() => {
    const renderer = refs.rendererRef.current;
    const notify = refs.onFirstFrameRef.current;
    if (!(renderer && notify) || refs.deskHiddenRef.current) {
      return;
    }
    renderer
      .captureFrameBitmap(getFrameState(false))
      .then((bitmap) => {
        if (bitmap) {
          refs.onFirstFrameRef.current?.(bitmap);
        }
      })
      .catch(() => undefined);
  }, [getFrameState, refs]);
  const captureForSweepRef = useRef(captureForSweep);
  captureForSweepRef.current = captureForSweep;
  const tickRef = useRef<(now: number) => void>(() => undefined);
  const scheduleFrame = useCallback(() => {
    if (refs.rafIdRef.current === null) {
      refs.rafIdRef.current = requestAnimationFrame((now) =>
        tickRef.current(now)
      );
    }
  }, [refs]);
  // Between two frames of a settled sky there is nothing to look out for, so
  // the loop sleeps through instead of asking at every refresh.
  const ambientTimerRef = useRef<number | undefined>(undefined);
  const sleepUntilFrame = (ms: number) => {
    ambientTimerRef.current = window.setTimeout(
      scheduleFrame,
      Math.max(0, ms - WAKE_EARLY_MS)
    );
  };
  useEffect(() => () => window.clearTimeout(ambientTimerRef.current), []);
  const wakeLoop = useCallback(() => {
    refs.ambientDeadlineRef.current = null;
    if (!refs.closingRef.current) {
      scheduleFrame();
    }
  }, [refs, scheduleFrame]);
  const handleDockLayout = useMossDockGlass({
    measureGlassLenses,
    refs,
    tickRef,
    wakeLoop,
  });
  const resetDeskWindowStyle = useCallback(() => {
    resetDeskStyle(refs.canvasWindowRef.current?.current);
  }, [refs]);
  useEffect(() => resetDeskWindowStyle, [resetDeskWindowStyle]);
  useMossScreenPlace(refs);
  useEffect(() => {
    refs.nightRef.current = night;
    wakeLoop();
  }, [night, refs, wakeLoop]);
  useEffect(() => {
    if (deskHidden) {
      measureGlassLenses();
      setHudShown(true);
    }
    wakeLoop();
  }, [deskHidden, measureGlassLenses, setHudShown, wakeLoop]);
  tickRef.current = (now: number) => {
    refs.rafIdRef.current = null;
    window.clearTimeout(ambientTimerRef.current);
    if (
      refs.closingRef.current &&
      refs.transitionPhaseRef.current !== "descent"
    ) {
      return;
    }
    const deadline = refs.ambientDeadlineRef.current;
    if (deadline !== null && now + 0.5 < deadline) {
      scheduleFrame();
      return;
    }
    const dt =
      refs.lastFrameMsRef.current === null
        ? 1 / 60
        : clamp((now - refs.lastFrameMsRef.current) / 1000, 0.001, 0.05);
    refs.lastFrameMsRef.current = now;
    refs.lastDtRef.current = dt;
    refs.timeSecondsRef.current += dt;
    const brushDecay = Math.exp(-12 * dt);
    refs.pointerBrushRef.current.velX *= brushDecay;
    refs.pointerBrushRef.current.velY *= brushDecay;
    const reduced = prefersReducedMotion();
    const { height, width } = getViewportSize();
    if (
      !advanceMossFlight({
        height,
        measureGlassLenses,
        now,
        reduced,
        refs,
        resetDeskWindowStyle,
        showHud: () => setHudShown(true),
        width,
      })
    ) {
      return;
    }
    advanceMossMotion(refs, reduced, dt, now, width, height);
    syncMossTrip(refs, now, width, height);
    syncMossScreenLayer(refs, width, height, reduced);
    syncMossStrip(refs, setStripIndex);
    const videoPlaying = syncVideoPlayback();
    const renderer = refs.rendererRef.current;
    const frame = renderer ? getFrameState() : null;
    if (renderer && frame) {
      renderer.render(frame);
      if (!refs.firstFrameSentRef.current) {
        refs.firstFrameSentRef.current = true;
        captureForSweep();
      }
    }
    const isSettled = isMossSettled(refs, reduced, videoPlaying);
    if (isSettled && !renderer?.animated) {
      refs.lastFrameMsRef.current = null;
      return;
    }
    if (isSettled && frame && !frame.pointerActive && !frame.ripple) {
      const next = (deadline ?? now) + AMBIENT_FRAME_MS;
      refs.ambientDeadlineRef.current =
        next > now ? next : now + AMBIENT_FRAME_MS;
      sleepUntilFrame(refs.ambientDeadlineRef.current - now);
      return;
    }
    refs.ambientDeadlineRef.current = null;
    scheduleFrame();
  };
  return {
    captureForSweep,
    captureForSweepRef,
    handleDockLayout,
    resetDeskWindowStyle,
    scheduleFrame,
    wakeLoop,
  };
};
