import { useSetAtom } from "jotai";
import {
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { loadTimeMachine } from "@/components/time-machine/load-time-machine";
import { timecarLeavingAtom } from "@/context/atoms";
import { useCanvasSession } from "@/context/canvas-session";
import { waitForDeskStage } from "@/lib/desk/desk-stage";
import { STOPPED_MS } from "@/lib/time-machine/flux-charge";
import {
  getPictureScale,
  recordTimecar,
} from "@/lib/time-machine/timecar-picture";
import { offerTimecar } from "@/lib/time-machine/timecar-rider";

import type { Trip } from "./trip";

/** Without a time machine to open, the car comes back on its own. */
const RETURN_WITHOUT_TIME_MACHINE_MS = 1200;
/** A first click charges the car this long at most while its 3D self loads. */
const LAYER_WAIT_MS = 900;
/** And this long for it to clear its way and fill up enough to go. */
const STAGE_WAIT_MS = 1100;

const loadLayer = async () => {
  const module = await loadTimeMachine();
  return await module.loadJourneyLayer();
};

const nextFrame = () =>
  new Promise((resolve) => {
    requestAnimationFrame(resolve);
  });

/** The 3D car starts out wearing what the desk shows; the lamp redraws it. */
const takePicture = async (button: HTMLButtonElement) => {
  recordTimecar(getPictureScale(button.getBoundingClientRect().width));
  await nextFrame();
  await nextFrame();
};

/** The 3D car, if it is there within the wait. */
const waitForLayer = () =>
  Promise.race([
    loadLayer().catch(() => null),
    new Promise<null>((resolve) => {
      setTimeout(() => resolve(null), LAYER_WAIT_MS);
    }),
  ]);

/**
 * Where the car is. With its 3D self built, the time machine takes the car
 * along from the click and brings it back (`offerTimecar`); without, it
 * leaves and arrives by the desk's own effect (FluxCharge) and the room opens
 * in between.
 */
export const useTimecarTrip = (
  buttonRef: RefObject<HTMLButtonElement | null>,
  hasEffect: boolean
) => {
  const { openTimeMachine, timeMachineReturning } = useCanvasSession();
  const [trip, setTrip] = useState<Trip>("parked");
  /** How far into its arrival the car comes back, ms. */
  const [arrivedMs, setArrivedMs] = useState(0);
  const [isBoarding, setBoarding] = useState(false);
  const setLeaving = useSetAtom(timecarLeavingAtom);
  const isLeaving = isBoarding || trip === "departing";
  useEffect(() => {
    setLeaving(isLeaving);
    return () => setLeaving(false);
  }, [isLeaving, setLeaving]);
  const isMountedRef = useRef<boolean>(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      offerTimecar(null);
    };
  }, []);

  // Start the arrival flashes before the desk is back at full size.
  useEffect(() => {
    if (timeMachineReturning) {
      setArrivedMs(0);
      setTrip((current) => (current === "away" ? "returning" : current));
    }
  }, [timeMachineReturning]);

  // Nothing opened (no session): bring the car back anyway.
  useEffect(() => {
    if (trip !== "away" || openTimeMachine) {
      return;
    }
    const timer = window.setTimeout(
      () => setTrip("returning"),
      RETURN_WITHOUT_TIME_MACHINE_MS
    );
    return () => window.clearTimeout(timer);
  }, [openTimeMachine, trip]);

  const open = useCallback(() => {
    const button = buttonRef.current;
    if (button) {
      openTimeMachine?.(button);
    }
  }, [buttonRef, openTimeMachine]);

  const board = useCallback(
    (button: HTMLButtonElement) => {
      offerTimecar({
        getBox: () => button.getBoundingClientRect(),
        onBoarded: () => {
          setBoarding(false);
          setTrip("away");
        },
        onParked: () => {
          // Driven home in 3D, its arrival starts where it has just stopped.
          setArrivedMs(STOPPED_MS);
          setTrip("returning");
        },
        onRewound: () => {
          setBoarding(false);
          setTrip("parked");
        },
        setShown: (share) => {
          button.style.opacity = share < 1 ? String(share) : "";
        },
      });
      open();
    },
    [open]
  );

  const depart = useCallback(async () => {
    const button = buttonRef.current;
    if (isBoarding || trip === "departing" || trip === "away" || !button) {
      return;
    }
    offerTimecar(null);
    const isStill = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (!hasEffect || isStill) {
      open();
      return;
    }
    if (openTimeMachine) {
      setBoarding(true);
      const layer = await waitForLayer();
      if (!isMountedRef.current) {
        return;
      }
      if (layer) {
        await waitForDeskStage(STAGE_WAIT_MS);
        await takePicture(button);
        if (!isMountedRef.current) {
          return;
        }
        board(button);
        return;
      }
      setBoarding(false);
    }
    setTrip("departing");
  }, [board, buttonRef, hasEffect, isBoarding, open, openTimeMachine, trip]);

  const handleDeparted = useCallback(() => {
    setTrip("away");
    open();
  }, [open]);
  const handleReturned = useCallback(() => setTrip("parked"), []);
  return {
    arrivedMs,
    depart,
    handleDeparted,
    handleReturned,
    isBoarding,
    trip,
  };
};
