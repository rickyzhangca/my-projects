import { useAtom } from "jotai";
import {
  type FocusEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import type { TimecarCardContent } from "@/cards/registry";
import { createCarGlow } from "@/components/lighting/car/car-glow";
import { warmTimeMachine } from "@/components/time-machine/load-time-machine";
import { deskLampAtom } from "@/context/atoms";
import { hoverOnly } from "@/hooks/use-touch-input";
import { AnalyticsEvents, track } from "@/lib/analytics";
import { tw } from "@/lib/utils";

import { type FluxChargeType, loadFluxCharge } from "./load-flux-charge";
import { TimecarBody } from "./timecar-body";
import type { Trip } from "./trip";
import { useTimecarTrip } from "./use-timecar-trip";
import { useWarmInView } from "./use-warm-in-view";

const WIDTH = 248;
const HEIGHT = 117;

const isAtHome = (trip: Trip) => trip === "parked" || trip === "returning";

interface TimecarCardProps {
  content: TimecarCardContent;
  /** True while another canvas item, overlay or reader sits over the desk. */
  obscured?: boolean;
}

/** Hover or keyboard focus charges the car. A click opens the time machine. */
export const TimecarCard = ({
  content,
  obscured = false,
}: TimecarCardProps) => {
  const [isLampOn, setLampOn] = useAtom(deskLampAtom);
  const [isLitReady, setLitReady] = useState(false);
  const [isCharging, setCharging] = useState(false);
  if (obscured && isCharging) {
    setCharging(false);
  }
  const [FluxCharge, setFluxCharge] = useState<FluxChargeType | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const loadEffect = useCallback(async () => {
    try {
      const component = await loadFluxCharge();
      setFluxCharge(() => component);
      return true;
    } catch {
      // Without the effect, a click opens the time machine directly.
      return false;
    }
  }, []);
  const {
    arrivedMs,
    depart,
    handleDeparted,
    handleReturned,
    isBoarding,
    trip,
  } = useTimecarTrip(buttonRef, FluxCharge !== null, loadEffect);
  // Set when the window, not the car, lost focus: switching back to the tab
  // focuses the car again, wherever the pointer is.
  const windowBlurredRef = useRef<boolean>(false);
  // The lights the effect throws on the lamp-lit car.
  const [glow] = useState(createCarGlow);
  // The DOM image gives way once WebGPU has drawn its first frame.
  const isDomHidden = isLampOn && isLitReady;
  const handleLitFail = useCallback(() => setLampOn(false), [setLampOn]);
  const handleLitReady = useCallback(() => setLitReady(true), []);

  useEffect(() => {
    if (!isLampOn) {
      setLitReady(false);
    }
  }, [isLampOn]);

  const warm = useCallback(() => {
    warmTimeMachine();
    void loadEffect();
  }, [loadEffect]);

  useWarmInView(buttonRef, warm, obscured);

  const handleClick = useCallback(() => {
    if (trip !== "departing" && trip !== "away" && !isBoarding) {
      track(AnalyticsEvents.TIME_MACHINE_OPEN);
      depart().catch(() => {
        // Every wait in it has its own way out.
      });
    }
  }, [depart, isBoarding, trip]);
  const startCharging = useCallback(() => {
    warm();
    // Focus comes back to the car as it returns; it should not charge again.
    if (trip === "parked" && !obscured) {
      setCharging(true);
    }
  }, [obscured, trip, warm]);
  // Home, it charges again at the first move over it, thawed or not; a
  // pointer that has rested there since the click does not count.
  const handlePointerMove = useCallback(
    ({ movementX, movementY, pointerType }: PointerEvent) => {
      const isMove = movementX !== 0 || movementY !== 0;
      if (isMove && pointerType !== "touch" && isAtHome(trip) && !obscured) {
        setCharging(true);
      }
    },
    [obscured, trip]
  );
  const stopCharging = useCallback(() => setCharging(false), []);
  const handleFocus = useCallback(
    (event: FocusEvent<HTMLButtonElement>) => {
      const isWindowReturn = windowBlurredRef.current;
      windowBlurredRef.current = false;
      // Only keyboard focus charges it: a click focuses it too, and focus
      // restored by the browser or the time machine is not a visit.
      if (!isWindowReturn && event.currentTarget.matches(":focus-visible")) {
        startCharging();
      } else {
        warm();
      }
    },
    [startCharging, warm]
  );
  const handleBlur = useCallback((event: FocusEvent<HTMLButtonElement>) => {
    // The car keeps focus while the window is in the background.
    windowBlurredRef.current = document.activeElement === event.currentTarget;
    setCharging(false);
  }, []);

  return (
    <button
      aria-label="Time travel to earlier portfolios"
      className={tw(
        "relative block cursor-pointer rounded-[18px]",
        "outline-none"
      )}
      onBlur={handleBlur}
      onClick={handleClick}
      onFocus={handleFocus}
      onPointerEnter={hoverOnly(startCharging)}
      onPointerLeave={stopCharging}
      onPointerMove={handlePointerMove}
      ref={buttonRef}
      style={{ height: HEIGHT, width: WIDTH }}
      type="button"
    >
      <TimecarBody
        bodyRef={bodyRef}
        content={content}
        glow={glow}
        height={HEIGHT}
        isDomHidden={isDomHidden}
        isLampOn={isLampOn}
        onLitFail={handleLitFail}
        onLitReady={handleLitReady}
        parked={trip === "parked"}
        width={WIDTH}
      />
      {FluxCharge ? (
        <FluxCharge
          bodyRef={bodyRef}
          arrivedMs={arrivedMs}
          charging={(isCharging && isAtHome(trip)) || isBoarding}
          glow={glow}
          height={HEIGHT}
          image={content.image}
          lampOn={isLampOn}
          // Boarding, its light stays on the desk until the camera has it.
          obscured={obscured && !isBoarding}
          onDeparted={handleDeparted}
          onReturned={handleReturned}
          trip={trip}
          width={WIDTH}
        />
      ) : null}
    </button>
  );
};
