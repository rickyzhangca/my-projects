import { useEffect, useRef } from "react";

import type { PaperPlaneVariant } from "@/lib/origami/origami-plane";
import { buildPlaneMatrix } from "@/lib/plane/plane-flight";

import { registerDeskCaster } from "../desk/desk-proxies";
import { wakeLamp } from "../lamp/desk-lamp";
import { runLitSurface } from "../surface/lit-surface";
import { createPlaneMotion } from "./lit-plane-motion";
import {
  BODY_STYLE,
  type LitPaperPlaneProps,
  PLANE_BODY_MARGIN,
  PLANE_EYE_OFFSET_Y,
  PLANE_PERSPECTIVE,
  PLANE_SHADOW_MARGIN,
  PLANE_SHADOW_SCALE,
  SHADOW_STYLE,
  viewAround,
} from "./lit-plane-support";
import { attachPaperPlane } from "./plane-renderer";
import { planeShadowCaster } from "./plane-shadow-outline";

export type { PlaneInteractionState } from "./lit-plane-support";

/**
 * Draws the resting/hovering 3D rigid-origami paper airplane on the desk in
 * WebGPU (4x MSAA + depth buffer + analytical Gaussian desk shadow + Cycles UV
 * maps & PRT), and plays a real-time unfold -> flat sheet -> refold transition
 * whenever `variant` changes.
 */
export const LitPaperPlane = ({
  interactionRef,
  onMorphChange,
  onReady,
  onSettledOnDesk,
  variant,
  wakeSignal,
}: LitPaperPlaneProps) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const shadowRef = useRef<HTMLCanvasElement | null>(null);
  const onMorphChangeRef = useRef(onMorphChange);
  const onReadyRef = useRef(onReady);
  const onSettledOnDeskRef = useRef(onSettledOnDesk);
  const selectedVariantRef = useRef(variant);
  const prepareVariantRef = useRef<
    ((variant: PaperPlaneVariant) => Promise<void>) | null
  >(null);

  useEffect(() => {
    onMorphChangeRef.current = onMorphChange;
  }, [onMorphChange]);

  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);

  useEffect(() => {
    onSettledOnDeskRef.current = onSettledOnDesk;
  }, [onSettledOnDesk]);

  useEffect(() => {
    selectedVariantRef.current = variant;
    void prepareVariantRef.current?.(variant);
  }, [variant]);

  useEffect(() => {
    if (wakeSignal > 0) {
      wakeLamp();
    }
  }, [wakeSignal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const shadowCanvas = shadowRef.current;
    const element = canvas?.parentElement;
    if (!(canvas && shadowCanvas && element)) {
      return;
    }

    const targetVariant = { current: selectedVariantRef.current };
    const motion = createPlaneMotion(
      interactionRef,
      targetVariant,
      (morphing) => onMorphChangeRef.current?.(morphing)
    );

    const caster = planeShadowCaster(motion);
    let ready = false;
    const unregister = registerDeskCaster(element, () =>
      ready && !interactionRef.current.away ? caster() : null
    );
    const stop = runLitSurface({
      attach: async (signal) => {
        const surface = await attachPaperPlane(
          canvas,
          motion.activeVariant,
          signal,
          shadowCanvas
        );
        if (!signal.aborted) {
          const prepareVariant = async (choice: PaperPlaneVariant) => {
            try {
              await surface.prepareVariant(choice);
              if (!signal.aborted && selectedVariantRef.current === choice) {
                targetVariant.current = choice;
                wakeLamp();
              }
            } catch (error) {
              if (!signal.aborted) {
                console.warn("Paper plane variant unavailable", error);
              }
            }
          };
          prepareVariantRef.current = prepareVariant;
          if (selectedVariantRef.current !== targetVariant.current) {
            void prepareVariant(selectedVariantRef.current);
          }
        }
        return surface;
      },
      draw: (
        surface,
        { height, intensity, light, pixelScale, rig, shadows, width }
      ) => {
        const { away } = interactionRef.current;
        const cx = width * 0.5;
        const cy = height * 0.5;
        const card = { height, width };
        surface.render({
          ...viewAround(card, PLANE_SHADOW_MARGIN, PLANE_SHADOW_SCALE),
          body: viewAround(card, PLANE_BODY_MARGIN, pixelScale),
          bodyOpacity: away ? 0 : motion.pose.opacity,
          camera: { x: cx, y: cy + PLANE_EYE_OFFSET_Y, z: PLANE_PERSPECTIVE },
          fadeShadowBorder: true,
          foldProgress: motion.foldProgress,
          intensity,
          light,
          planePos: { x: cx + motion.pose.glide, y: cy, z: motion.pose.lift },
          rig,
          rotation: buildPlaneMatrix(0, motion.pose.pitch, motion.pose.roll),
          scale: 1,
          shadowMargin: PLANE_SHADOW_MARGIN,
          shadowOpacity: away ? 0 : motion.pose.shadowOpacity,
          shadows,
          variant: motion.activeVariant,
        });
        if (!away) {
          onSettledOnDeskRef.current?.();
        }
      },
      element,
      holdsEntrance: true,
      label: "Paper plane lighting",
      onReady: () => {
        ready = true;
        onReadyRef.current();
        wakeLamp();
      },
      overhang: PLANE_BODY_MARGIN,
      receiverHeight: () =>
        Math.max(0, motion.pose.lift) + 28 * motion.foldProgress,
      step: motion.step,
      warmOffscreen: true,
    });

    return () => {
      unregister();
      prepareVariantRef.current = null;
      stop();
    };
  }, [interactionRef]);

  return (
    <>
      <canvas
        className="pointer-events-none absolute max-w-none"
        data-glass-skip=""
        ref={shadowRef}
        style={SHADOW_STYLE}
      />
      <canvas
        className="pointer-events-none absolute max-w-none"
        data-glass-skip=""
        ref={canvasRef}
        style={BODY_STYLE}
      />
    </>
  );
};
