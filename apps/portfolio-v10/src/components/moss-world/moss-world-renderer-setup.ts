import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useEffect,
  useLayoutEffect,
} from "react";

import { clampMossCamera } from "@/lib/moss/moss-floor";

import {
  getViewportSize,
  prefersReducedMotion,
} from "./moss-world-environment";
import type { MossWorldRefs } from "./moss-world-refs";
import { createMossRenderer } from "./renderer/moss-renderer";
import { useMossScreenPlace } from "./screen/moss-screen-place";

interface SetupOptions {
  activeIndex: number;
  activeSlide: number;
  captureForSweepRef: RefObject<() => void>;
  hudMounted: boolean;
  loadSelectedVideo: () => void;
  measureGlassLenses: () => void;
  pushActiveMedia: () => void;
  refs: MossWorldRefs;
  setHudShown: Dispatch<SetStateAction<boolean>>;
  setIsFallback: Dispatch<SetStateAction<boolean>>;
  wakeLoop: () => void;
}

const ASSET_CAPTURE_WINDOW_MS = 2500;
const MAX_STAGE_DPR = 2;

export const useMossRendererSetup = ({
  activeIndex,
  activeSlide,
  captureForSweepRef,
  hudMounted,
  loadSelectedVideo,
  measureGlassLenses,
  pushActiveMedia,
  refs,
  setHudShown,
  setIsFallback,
  wakeLoop,
}: SetupOptions) => {
  useMossScreenPlace(refs, hudMounted);
  // Runs again for each project and slide: both change what the lenses cover.
  useLayoutEffect(() => {
    measureGlassLenses();
    wakeLoop();
  }, [activeIndex, activeSlide, hudMounted, measureGlassLenses, wakeLoop]);
  useEffect(() => {
    if (!hudMounted || typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver(() => {
      measureGlassLenses();
      wakeLoop();
    });
    if (refs.hudCardRef.current) {
      observer.observe(refs.hudCardRef.current);
    }
    if (refs.backButtonRef.current) {
      observer.observe(refs.backButtonRef.current);
    }
    return () => observer.disconnect();
  }, [hudMounted, measureGlassLenses, refs, wakeLoop]);
  useEffect(() => {
    const canvas = refs.canvasRef.current;
    if (!canvas) {
      setIsFallback(true);
      return;
    }
    const abortController = new AbortController();
    let destroyed = false;
    const handleResize = () => {
      const { height: vh, width: vw } = getViewportSize();
      refs.targetCameraRef.current = clampMossCamera(
        refs.targetCameraRef.current,
        vw,
        vh
      );
      refs.currentCameraRef.current = clampMossCamera(
        refs.currentCameraRef.current,
        vw,
        vh
      );
      measureGlassLenses();
      const dpr = Math.min(MAX_STAGE_DPR, window.devicePixelRatio || 1);
      refs.rendererRef.current?.resize(vw, vh, dpr);
      wakeLoop();
    };
    createMossRenderer(canvas, abortController.signal, {
      onAssetReady: () => {
        wakeLoop();
        if (
          performance.now() - refs.mountedAtRef.current <
          ASSET_CAPTURE_WINDOW_MS
        ) {
          captureForSweepRef.current();
        }
      },
      onFrameNeeded: wakeLoop,
      reducedMotion: prefersReducedMotion(),
    })
      .then((renderer) => {
        if (destroyed || abortController.signal.aborted) {
          renderer?.destroy();
          return;
        }
        if (!renderer) {
          setIsFallback(true);
          setHudShown(true);
          refs.onAscentCompleteRef.current?.();
          return;
        }
        refs.rendererRef.current = renderer;
        const { height: vh, width: vw } = getViewportSize();
        const dpr = Math.min(MAX_STAGE_DPR, window.devicePixelRatio || 1);
        renderer.resize(vw, vh, dpr);
        measureGlassLenses();
        loadSelectedVideo();
        pushActiveMedia();
        const readyNow = performance.now();
        if (refs.transitionPhaseRef.current === "ascent") {
          refs.transitionStartMsRef.current = readyNow;
        }
        wakeLoop();
      })
      .catch(() => {
        if (!destroyed) {
          setIsFallback(true);
          setHudShown(true);
          refs.onAscentCompleteRef.current?.();
        }
      });
    window.addEventListener("resize", handleResize, { passive: true });
    return () => {
      destroyed = true;
      abortController.abort();
      window.removeEventListener("resize", handleResize);
      if (refs.rafIdRef.current !== null) {
        cancelAnimationFrame(refs.rafIdRef.current);
        refs.rafIdRef.current = null;
      }
      refs.rendererRef.current?.destroy();
      refs.rendererRef.current = null;
    };
  }, [
    captureForSweepRef,
    loadSelectedVideo,
    measureGlassLenses,
    pushActiveMedia,
    refs,
    setHudShown,
    setIsFallback,
    wakeLoop,
  ]);
};
