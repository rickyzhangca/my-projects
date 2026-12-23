import type { RefObject } from "react";

import type { CarGlow } from "@/components/lighting/car/car-glow";
import type { LampPosition } from "@/components/lighting/lamp/desk-lamp";

import type { Trip } from "../trip";

export interface ChargeRuntimeOptions {
  arrivedRef: RefObject<number>;
  bodyRef: RefObject<HTMLDivElement | null>;
  callbacksRef: RefObject<{ onDeparted: () => void; onReturned: () => void }>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  chargingRef: RefObject<boolean>;
  glow?: CarGlow;
  glowCanvasRef: RefObject<HTMLCanvasElement | null>;
  height: number;
  image: string;
  lampRef: RefObject<LampPosition | null>;
  obscuredRef: RefObject<boolean>;
  quenchRef: RefObject<(trip: Trip) => void>;
  shaderCanvasRef: RefObject<HTMLCanvasElement | null>;
  startRef: RefObject<() => void>;
  tripRef: RefObject<Trip>;
  width: number;
}
