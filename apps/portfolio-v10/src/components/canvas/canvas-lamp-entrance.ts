"use no memo";

import { useSetAtom } from "jotai";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { usePendingLitFolders } from "@/components/lighting/folder/folder-readiness";
import {
  hideLampScene,
  holdLampShadows,
  setLightingMode,
} from "@/components/lighting/lamp/desk-lamp";
import { lightingModeAtom } from "@/context/atoms";
import { useCanvasEntrance } from "@/hooks/canvas/use-canvas-entrance";
import { useSystemColorScheme } from "@/hooks/use-color-scheme";
import {
  useDefaultDeskLamp,
  useDeskLampProbe,
} from "@/hooks/use-default-desk-lamp";
import { isTouchDesk } from "@/hooks/use-touch-input";
import {
  ENTRANCE_DURATION_MS,
  ENTRANCE_FALL_MS,
  getEntranceDelays,
  getFallCenter,
} from "@/lib/canvas/canvas-entrance";
import type { CanvasLayout } from "@/lib/canvas/canvas-layout";
import type { LightingMode } from "@/lib/lamp/lamp-config";
import type { CanvasItem } from "@/types/canvas";

const LAMP_START_TIMEOUT_MS = 10_000;

interface CanvasLampEntranceOptions {
  baselineItems: CanvasItem[];
  containerRef: Parameters<typeof useCanvasEntrance>[0];
  isLampOn: boolean;
  layout: CanvasLayout;
  lightingMode: LightingMode;
  onCanvasEntrance?: () => void;
}

/** The scene's entrance, held for the lamp, and the lamp's own start-up. */
export const useCanvasLampEntrance = ({
  baselineItems,
  containerRef,
  isLampOn,
  layout,
  lightingMode,
  onCanvasEntrance,
}: CanvasLampEntranceOptions) => {
  const [entranceDelays] = useState(() => getEntranceDelays(baselineItems));
  // Keep the renderer stable when a mouse connects during a touch session.
  const [lightweight] = useState(() => layout.compact || isTouchDesk());
  const probe = useDeskLampProbe(!lightweight);
  const [timedOut, setTimedOut] = useState(false);
  const lampProbe = timedOut ? "none" : probe;
  const setMode = useSetAtom(lightingModeAtom);
  // Only read while the scene waits; a lamp switched on later casts its
  // shadows as the room dims.
  const [haveLampShadowsCast, setLampShadowsCast] = useState(false);
  const handleLampShadowsCast = useCallback(() => setLampShadowsCast(true), []);
  const shadowHostRef = useRef<HTMLDivElement | null>(null);
  // A lamp coming on holds the first view until it has cast its shadows, so
  // they rise with the cards instead of appearing once they have settled.
  // Lit folders hold it too: turning from their CSS look to frosted glass
  // after the wave read as a flash of the folders alone.
  const pendingLitFolders = usePendingLitFolders();
  const isLampComing =
    lampProbe === "pending" ||
    ((lampProbe === "found" || isLampOn) && !haveLampShadowsCast) ||
    (isLampOn && pendingLitFolders > 0);
  const entrance = useCanvasEntrance(
    containerRef,
    lightweight ? ENTRANCE_DURATION_MS : ENTRANCE_FALL_MS,
    isLampComing
  );
  // Settled as the entrance starts: a switch to day halfway through it must
  // not have the cards, lying there already, rise after all.
  const isNight = lightingMode === "nocturne";
  const [isNightEntrance, setNightEntrance] = useState(isNight);
  if (entrance === "waiting" && isNightEntrance !== isNight) {
    setNightEntrance(isNight);
  }
  useDefaultDeskLamp(lampProbe, entrance);
  const waitingForLamp = entrance === "waiting" && isLampComing;
  useEffect(() => {
    if (!waitingForLamp) {
      return;
    }
    // A stalled GPU must leave a usable DOM desk, not a late lighting swap.
    const timer = window.setTimeout(() => {
      console.warn("Desk lamp startup timed out; using DOM lighting");
      setTimedOut(true);
      setMode("off");
    }, LAMP_START_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [setMode, waitingForLamp]);
  useSystemColorScheme();
  useLayoutEffect(() => {
    if (lightingMode !== "off" || timedOut) {
      setLightingMode(lightingMode);
    }
  }, [lightingMode, timedOut]);
  useLayoutEffect(() => {
    const frame = containerRef.current;
    const canvas = frame?.querySelector(".react-transform-component");
    if (!(frame && canvas) || entrance !== "playing" || lightweight) {
      return;
    }
    const { a, e, f } = new DOMMatrix(getComputedStyle(canvas).transform);
    frame.style.setProperty(
      "--fall-center",
      getFallCenter(
        { height: frame.clientHeight, width: frame.clientWidth },
        { scale: a, x: e, y: f }
      )
    );
  }, [containerRef, entrance, lightweight]);
  useLayoutEffect(() => {
    hideLampScene(entrance === "waiting");
    holdLampShadows(entrance === "playing");
    return () => {
      hideLampScene(false);
      holdLampShadows(false);
    };
  }, [entrance]);
  useEffect(() => {
    if (entrance !== "waiting") {
      onCanvasEntrance?.();
    }
  }, [entrance, onCanvasEntrance]);
  return {
    entrance,
    entranceDelays,
    handleLampShadowsCast,
    isNightEntrance,
    lightweight,
    shadowHostRef,
  };
};
