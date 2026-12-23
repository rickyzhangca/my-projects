import { useEffect, useRef } from "react";

import { ID1_RADIUS, ID1_THICKNESS } from "@/lib/id1";

import {
  isDeskShadowPlaneReady,
  registerDeskCaster,
} from "../desk/desk-proxies";
import { wakeLamp } from "../lamp/desk-lamp";
import { runLitSurface } from "../surface/lit-surface";
import { attachId1 } from "./id1-renderer";
import { createId1Motion } from "./lit-id1-motion";
import {
  type LitId1Props,
  loadScreenFont,
  SHADOW_MARGIN,
} from "./lit-id1-support";

/**
 * Draws ID-1 with WebGPU in true 90° top-down plan view, relighting the
 * unit `tools/blender/id1-bake.py` models and renders in Cycles on a strict
 * 11px modular grid: cool-silver CNC bead-blasted aluminium with a crisp
 * 2.2px 45° perimeter bevel, a 1.4px diamond-cut display chamfer cradling
 * curved 2.5D cover glass over a recessed OLED die, a flush 8.5px telemetry
 * LED diffuser that blips on each hover/focus entry and flashes on click, a
 * 22px concave copy button, a proud TX-6 circular CNC aluminium mail
 * button, and three bottom-flush hinged paddles. Geometry comes from
 * `src/lib/id1.ts`, and once every motion and LED decay lands on exact rest
 * the surface stops asking for frames.
 */
export const LitId1 = ({ active, onReady, pressed }: LitId1Props) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onReadyRef = useRef(onReady);
  const activeRef = useRef(active);
  const pressedRef = useRef(pressed);

  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);

  useEffect(() => {
    activeRef.current = active;
    pressedRef.current = pressed;
    wakeLamp();
  }, [active, pressed]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const element = canvas?.parentElement;
    if (!(canvas && element)) {
      return;
    }
    loadScreenFont();
    const motion = createId1Motion(element);
    const { state } = motion;

    const unregisterCaster = registerDeskCaster(element, () => ({
      bottomZ: 0,
      depth: 1,
      planeOwned: true,
      radius: ID1_RADIUS,
      restZ: ID1_THICKNESS,
      shape: "box",
      topZ: ID1_THICKNESS,
    }));

    const stop = runLitSurface({
      attach: (signal) => attachId1(canvas, signal),
      draw: (
        surface,
        { height, intensity, light, pixelScale, rig, shadows, width }
      ) =>
        surface.render({
          copyDip: state.copyDip,
          drawDeskShadow: !isDeskShadowPlaneReady(),
          drops: state.drops,
          glow: state.glow,
          height,
          intensity,
          light,
          mailDip: state.mailDip,
          margin: SHADOW_MARGIN,
          pixelHeight: Math.round((height + SHADOW_MARGIN * 2) * pixelScale),
          pixelWidth: Math.round((width + SHADOW_MARGIN * 2) * pixelScale),
          rig,
          shadows,
          width,
        }),
      element,
      holdsEntrance: true,
      label: "ID-1 lighting",
      onReady: () => onReadyRef.current(),
      overhang: SHADOW_MARGIN,
      receiverHeight: ID1_THICKNESS,
      step: (elapsed) => [
        ...motion.step(elapsed, activeRef.current, pressedRef.current),
        isDeskShadowPlaneReady() ? 1 : 0,
      ],
      // Lit before it scrolls into view, rather than dimming once on screen.
      warmOffscreen: true,
    });

    return () => {
      unregisterCaster();
      stop();
      motion.reset();
    };
  }, []);

  return (
    <canvas
      className="pointer-events-none absolute"
      ref={canvasRef}
      style={{
        height: `calc(100% + ${SHADOW_MARGIN * 2}px)`,
        left: -SHADOW_MARGIN,
        top: -SHADOW_MARGIN,
        width: `calc(100% + ${SHADOW_MARGIN * 2}px)`,
      }}
    />
  );
};
