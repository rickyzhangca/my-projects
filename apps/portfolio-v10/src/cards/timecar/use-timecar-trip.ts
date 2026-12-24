import { useSetAtom } from "jotai";
import {
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { timecarLeavingAtom } from "@/context/atoms";
import { useCanvasSession } from "@/context/canvas-session";
import { waitForDeskStage } from "@/lib/desk/desk-stage";
import { STOPPED_MS } from "@/lib/time-machine/flux-charge";
import { offerTimecar } from "@/lib/time-machine/timecar-rider";

import {
  EFFECT_WAIT_MS,
  LAYER_WAIT_MS,
  loadLayer,
  STAGE_WAIT_MS,
  takePicture,
  within,
} from "./departure-waits";
import type { Trip } from "./trip";

/** Without a time machine to open, the car comes back on its own. */
const RETURN_WITHOUT_TIME_MACHINE_MS = 1200;
/**
 * Where the car is. With its 3D self built, the time machine takes the car
 * along from the click and brings it back (`offerTimecar`); without, it
 * leaves and arrives by the desk's own effect (FluxCharge) and the room opens
 * in between.
 */
export const useTimecarTrip = (
  buttonRef: RefObject<HTMLButtonElement | null>,
  hasEffect: boolean,
  loadEffect: () => Promise<boolean>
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
    if (isStill) {
      open();
      return;
    }
    setBoarding(true);
    const isEffectThere =
      hasEffect || (await within(loadEffect(), EFFECT_WAIT_MS));
    if (!isMountedRef.current) {
      return;
    }
    if (!isEffectThere) {
      setBoarding(false);
      open();
      return;
    }
    if (openTimeMachine) {
      const layer = await within(loadLayer(), LAYER_WAIT_MS);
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
    }
    setBoarding(false);
    setTrip("departing");
  }, [
    board,
    buttonRef,
    hasEffect,
    isBoarding,
    loadEffect,
    open,
    openTimeMachine,
    trip,
  ]);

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
