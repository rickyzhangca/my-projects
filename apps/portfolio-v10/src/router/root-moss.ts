"use no memo";

import {
  useCallback,
  useDeferredValue,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  getLoadedMossWorld,
  loadMossWorld,
} from "@/components/moss-world/load-moss-world";
import { AnalyticsEvents, track } from "@/lib/analytics";

export type MossWorldComponent = Awaited<
  ReturnType<typeof loadMossWorld>
>["MossWorld"];

export function useRootMossWorld() {
  const [mossWorldState, setMossWorldState] = useState<{
    phase: "entering" | "open" | "exiting";
  } | null>(null);
  // The desk hears of each change in a render of its own: in one with Moss
  // World mounting or going, the two held up a frame of the flight together.
  const mossDeskState = useDeferredValue(mossWorldState);
  const [MossWorld, setMossWorld] = useState<MossWorldComponent | null>(null);
  const mossTriggerRef = useRef<HTMLElement | null>(null);
  const mossOpeningRef = useRef<boolean>(false);

  const openMossWorld = useCallback((trigger: HTMLElement) => {
    const loaded = getLoadedMossWorld();
    if (loaded) {
      track(AnalyticsEvents.MOSS_WORLD_OPEN);
      mossTriggerRef.current = trigger;
      setMossWorld(() => loaded.MossWorld);
      setMossWorldState({
        phase: "entering",
      });
      return;
    }
    if (mossOpeningRef.current) {
      return;
    }
    mossOpeningRef.current = true;
    track(AnalyticsEvents.MOSS_WORLD_OPEN);
    loadMossWorld()
      .then((worldModule) => {
        mossOpeningRef.current = false;
        mossTriggerRef.current = trigger;
        setMossWorld(() => worldModule.MossWorld);
        setMossWorldState({
          phase: "entering",
        });
      })
      .catch(() => {
        mossOpeningRef.current = false;
      });
  }, []);

  const handleMossAscentComplete = useCallback(() => {
    setMossWorldState((prev) =>
      prev && prev.phase === "entering" ? { ...prev, phase: "open" } : prev
    );
  }, []);

  const handleMossDescentStart = useCallback(() => {
    setMossWorldState((prev) => (prev ? { ...prev, phase: "exiting" } : null));
  }, []);

  const handleMossRequestClose = useCallback(
    (
      beforeScreen: TexImageSource | null,
      _origin: { x: number; y: number }
    ) => {
      if (
        typeof ImageBitmap !== "undefined" &&
        beforeScreen instanceof ImageBitmap
      ) {
        beforeScreen.close();
      }
      setMossWorldState(null);
    },
    []
  );

  useEffect(() => {
    // Until the desk has it too, the desk is inert and takes no focus.
    if (mossWorldState !== null || mossDeskState !== null) {
      return;
    }
    const trigger = mossTriggerRef.current;
    mossTriggerRef.current = null;
    if (trigger?.isConnected) {
      trigger.focus({ preventScroll: true });
    }
  }, [mossDeskState, mossWorldState]);

  return {
    MossWorld,
    handleMossAscentComplete,
    handleMossDescentStart,
    handleMossRequestClose,
    mossDeskState,
    mossWorldState,
    openMossWorld,
  };
}
