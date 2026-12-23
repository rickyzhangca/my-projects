import {
  ARRIVAL,
  getDriveDistance,
  getSliceTimes,
} from "@/lib/time-machine/flux-charge";

import { createDeskParting } from "../parting/desk-parting";
import { createArcAdder } from "./charge-arcs";
import { createArrivalBolts } from "./charge-arrival-bolts";
import { createChargeAssets } from "./charge-assets";
import { TRACKS } from "./charge-config";
import { createRoomDim } from "./charge-dim";
import { createChargeEffects } from "./charge-effects";
import { createEmission } from "./charge-emission";
import { createChargeFrame } from "./charge-frame";
import { createChargeLifecycle } from "./charge-lifecycle";
import { createChargeLoop } from "./charge-loop";
import { createMoteEmitter } from "./charge-mote-emitter";
import { createChargePaint } from "./charge-paint";
import { putChargePicture } from "./charge-picture";
import type { ChargeRuntimeOptions } from "./charge-runtime-options";
import { createChargeScene } from "./charge-scene";
import { createShade } from "./charge-shade";
import { createChargeSimulation } from "./charge-simulation";
import { createChargeState } from "./charge-state";

/** The charge the car needs before it can be sent off. */
const READY_LEVEL = 0.5;

export const mountChargeRuntime = ({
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
}: ChargeRuntimeOptions) => {
  const canvas = canvasRef.current;
  const glowCanvas = glowCanvasRef.current;
  const shaderCanvas = shaderCanvasRef.current;
  const context = canvas?.getContext("2d");
  if (!(canvas && glowCanvas && shaderCanvas && context)) {
    return;
  }
  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;
  const state = createChargeState(tripRef.current);
  const assets = createChargeAssets(
    shaderCanvas,
    image,
    width,
    height,
    () => state.trip,
    (photo) => {
      emission.load(photo).catch(() => {
        // Without WebGL2 the car charges by its lamp light alone.
      });
    }
  );
  const emission = createEmission(glowCanvas, width, height);
  const parting = createDeskParting(bodyRef, width, height);
  const shade = createShade(
    bodyRef,
    width,
    () => state.level > READY_LEVEL && parting.isLaneClear()
  );
  shade.warm();
  const dim = createRoomDim(shade, bodyRef, width, height);
  const driveDistance = getDriveDistance(width);
  const rear = width * TRACKS.rear;
  const slice = getSliceTimes(width, rear);
  const emergedMs =
    ARRIVAL.appearMs +
    ARRIVAL.slideMs *
      (1 - Math.sqrt(Math.max(0, (ARRIVAL.slidePx - width) / ARRIVAL.slidePx)));
  const effects = createChargeEffects({
    assets,
    bodyRef,
    driveDistance,
    emergedMs,
    height,
    obscuredRef,
    rear,
    reducedMotion,
    slice,
    state,
    width,
  });
  const addArc = createArcAdder(state);
  const spawnMotes = createMoteEmitter(width, height);
  const arrivalBolts = createArrivalBolts(height, addArc);
  const paint = createChargePaint({
    assets,
    canvas,
    context,
    effects,
    emission,
    getRoom: dim.getCarRoom,
    height,
    renderShader: (now, offset) =>
      scene.shader.render(now, offset, state.trip, state.departedAt),
    slice,
    state,
    width,
  });
  const scene = createChargeScene({
    assets,
    bodyRef,
    canvases: [glowCanvas, canvas],
    effects,
    getBumperGlow: paint.getBumperGlow,
    glow,
    height,
    lampRef,
    reducedMotion,
    shaderCanvas,
    slice,
    state,
    width,
  });
  const simulation = createChargeSimulation({
    arrivalBolts,
    arrivedRef,
    assets,
    callbacksRef,
    chargingRef,
    driveDistance,
    emergedMs,
    isShown: effects.isShown,
    measureDeskPoint: scene.measureDeskPoint,
    measureFireLength: scene.measureFireLength,
    shader: scene.shader,
    slice,
    spawnMotes,
    state,
    tripRef,
  });
  const run = createChargeFrame({
    chargingRef,
    dim,
    effects,
    emission,
    obscuredRef,
    paint,
    parting,
    putPicture: (offset) =>
      putChargePicture(canvas, shaderCanvas, glowCanvas, offset),
    reducedMotion,
    scene,
    simulation,
    state,
  });
  const loop = createChargeLoop({
    isDisposed: () => assets.disposed,
    requestOutline: assets.requestOutline,
    resize: paint.resize,
    run,
  });
  startRef.current = loop.start;
  const lifecycle = createChargeLifecycle({
    assets,
    body: bodyRef.current,
    canvases: [glowCanvas, canvas],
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
  });
  quenchRef.current = lifecycle.quench;
  if (
    (chargingRef.current && !obscuredRef.current) ||
    tripRef.current !== "parked"
  ) {
    startRef.current();
  }
  return lifecycle.dispose;
};
