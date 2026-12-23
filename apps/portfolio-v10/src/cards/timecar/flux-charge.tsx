import { type RefObject, useEffect, useLayoutEffect, useRef } from "react";

import type { CarGlow } from "@/components/lighting/car-glow";
import {
  type LampPosition,
  subscribeLamp,
} from "@/components/lighting/desk-lamp";

import { MARGIN } from "./charge-config";
import { mountChargeRuntime } from "./charge-runtime";

/** Where the car is in its trip to another version and back. */
export type Trip = "parked" | "departing" | "away" | "returning";

interface FluxChargeProps {
  /** How far into its arrival the car comes back, ms: 0 for all of it. */
  arrivedMs?: number;
  /** The car and its lighting, shaken, driven and hidden by the effect. */
  bodyRef: RefObject<HTMLDivElement | null>;
  charging: boolean;
  /** The lights it throws on the car, for the desk lamp's relit car. */
  glow?: CarGlow;
  height: number;
  /**
   * The car's photo: arcs jump between points on its outline, its cyan
   * conduits light up, and the shader brings it back and frosts it.
   */
  image: string;
  /** Whether the desk lamp is on: the landing's steam is lit by it. */
  lampOn?: boolean;
  /** True while another canvas item, overlay or reader sits over the desk. */
  obscured?: boolean;
  /** Called once the car has gone and the time machine should open. */
  onDeparted: () => void;
  /** Called once the returned car has thawed. */
  onReturned: () => void;
  trip: Trip;
  width: number;
}

/**
 * The time machine's trip, after the film. Resting the pointer on it
 * charges it: the emitter round its nose strikes and burns out to white, then
 * the tubes along its sides and over its roof, their light thrown back by the
 * steel; the room goes dim, its lamps come on, the engine shakes it, and what
 * lies in its way is thrown aside. Clicking surges the charge and the
 * car launches, squatting on its springs; a short way ahead the time slice
 * tears open, fed by bolts from its front corners, and the car drives into
 * it and is gone front to back, its cut edge white-hot, until the slice
 * snaps shut behind its tail in one flash. Twin fire trails erupt where its
 * rear tyres crossed and race on ahead, out of view, while the time
 * machine opens. When it closes, three flashes go off ahead of the car's
 * spot and it bursts out of the last, nose first, braking hard, iced over
 * and steaming. The tubes and lamps are a WebGL2 canvas (`charge-glow.glsl`)
 * and the bolts a 2D one, which ride along with the car; the slice, fire, smoke, flashes, frost and vapour are a WebGL2
 * shader (`trip-shader.glsl`). A frame loop runs only while any of it moves.
 */
export const FluxCharge = ({
  arrivedMs = 0,
  bodyRef,
  charging,
  glow,
  height,
  image,
  lampOn = false,
  obscured = false,
  onDeparted,
  onReturned,
  trip,
  width,
}: FluxChargeProps) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  // Where the desk lamp is, client px, while it is on.
  const lampRef = useRef<LampPosition | null>(null);
  const glowCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const shaderCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const chargingRef = useRef(charging && !obscured);
  const obscuredRef = useRef(obscured);
  const tripRef = useRef(trip);
  const arrivedRef = useRef(arrivedMs);
  const callbacksRef = useRef({ onDeparted, onReturned });
  const startRef = useRef<() => void>(() => undefined);
  const quenchRef = useRef<(at: Trip) => void>(() => undefined);

  useEffect(() => {
    callbacksRef.current = { onDeparted, onReturned };
  }, [onDeparted, onReturned]);

  useEffect(() => {
    if (!lampOn) {
      lampRef.current = null;
      return;
    }
    const unsubscribe = subscribeLamp((lamp) => {
      lampRef.current = { x: lamp.x, y: lamp.y };
    });
    return () => {
      unsubscribe();
      lampRef.current = null;
    };
  }, [lampOn]);

  useEffect(
    () =>
      mountChargeRuntime({
        arrivedRef,
        bodyRef,
        callbacksRef,
        canvasRef,
        chargingRef,
        glow,
        glowCanvasRef,
        height,
        image,
        lampRef,
        obscuredRef,
        quenchRef,
        shaderCanvasRef,
        startRef,
        tripRef,
        width,
      }),
    [bodyRef, glow, height, image, width]
  );

  useLayoutEffect(() => {
    obscuredRef.current = obscured;
    if (obscured) {
      chargingRef.current = false;
      quenchRef.current(trip);
    }
  }, [obscured, trip]);

  useEffect(() => {
    chargingRef.current = charging && !obscuredRef.current;
    arrivedRef.current = arrivedMs;
    // Home again, it may still have to put the desk back as it was.
    const isMoved = tripRef.current !== trip;
    tripRef.current = trip;
    if (chargingRef.current || trip !== "parked" || isMoved) {
      startRef.current();
    }
  }, [arrivedMs, charging, trip]);

  const style = {
    height: height + MARGIN * 2,
    left: -MARGIN,
    top: -MARGIN,
    width: width + MARGIN * 2,
  };
  return (
    <>
      <canvas
        aria-hidden
        className="pointer-events-none absolute"
        ref={shaderCanvasRef}
        style={style}
      />
      <canvas
        aria-hidden
        className="pointer-events-none absolute"
        ref={glowCanvasRef}
        style={style}
      />
      <canvas
        aria-hidden
        className="pointer-events-none absolute"
        ref={canvasRef}
        style={style}
      />
    </>
  );
};
