import type { RefObject } from "react";

import type { CarGlow } from "@/components/lighting/car/car-glow";
import { setLampFlare, wakeLamp } from "@/components/lighting/lamp/desk-lamp";
import { leanDesk } from "@/lib/desk/desk-lean";

import type { createDeskParting } from "../parting/desk-parting";
import type { Trip } from "../trip";
import type { createChargeAssets } from "./charge-assets";
import type { createRoomDim } from "./charge-dim";
import type { createEmission } from "./charge-emission";
import type { createChargeLoop } from "./charge-loop";
import type { createChargeScene } from "./charge-scene";
import type { createShade } from "./charge-shade";
import type { ChargeState } from "./charge-state";

interface LifecycleDependencies {
  assets: ReturnType<typeof createChargeAssets>;
  body: HTMLDivElement | null;
  canvases: readonly HTMLCanvasElement[];
  context: CanvasRenderingContext2D;
  dim: ReturnType<typeof createRoomDim>;
  emission: ReturnType<typeof createEmission>;
  glow: CarGlow | undefined;
  loop: ReturnType<typeof createChargeLoop>;
  parting: ReturnType<typeof createDeskParting>;
  quenchRef: RefObject<(trip: Trip) => void>;
  scene: ReturnType<typeof createChargeScene>;
  shade: ReturnType<typeof createShade>;
  startRef: RefObject<() => void>;
  state: ChargeState;
}

export const createChargeLifecycle = ({
  assets,
  body,
  canvases,
  context,
  dim,
  emission,
  glow,
  loop,
  parting,
  quenchRef,
  scene,
  shade,
  startRef,
  state,
}: LifecycleDependencies) => {
  const clearGlow = () => {
    let hadGlow = false;
    for (const light of glow?.lights ?? []) {
      if (light.intensity > 0) {
        light.intensity = 0;
        hadGlow = true;
      }
    }
    if (hadGlow) {
      wakeLamp();
    }
  };
  const clearBody = () => {
    if (body) {
      body.style.transform = "";
      body.style.opacity = "";
      body.style.clipPath = "";
    }
  };
  const clearCanvases = () => {
    for (const canvas of canvases) {
      canvas.style.transform = "";
      canvas.style.maskImage = "";
      canvas.style.setProperty("-webkit-mask-image", "");
    }
  };
  /** `trip`: where the car goes from here, which the loop has yet to see. */
  const quench = (trip: Trip) => {
    dim.clear();
    state.plasmaLight = 0;
    setLampFlare(null);
    if (state.trip === "parked") {
      state.level = 0;
      leanDesk(null, 0);
      state.impactSurge = 0;
      state.arcs = [];
      state.motes = [];
      state.sliceBolts = [];
      clearGlow();
      context.save();
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, context.canvas.width, context.canvas.height);
      context.restore();
      emission.clear();
      clearCanvases();
      clearBody();
      // Sent off, the car needs what it threw aside to stay there; covered
      // by something else, it lets it slide back underneath.
      const isMoving = trip === "parked" && !parting.isSettled();
      if (state.trails.length === 0 && !isMoving) {
        scene.shader.clear();
        loop.cancel();
      }
    }
  };
  const dispose = () => {
    assets.disposed = true;
    loop.cancel();
    clearTimeout(state.steamTimer);
    startRef.current = () => undefined;
    quenchRef.current = () => undefined;
    assets.renderer?.destroy();
    emission.destroy();
    parting.reset();
    dim.clear();
    shade.destroy();
    setLampFlare(null);
    leanDesk(null, 0);
    clearGlow();
    clearCanvases();
    clearBody();
  };
  return { dispose, quench };
};
