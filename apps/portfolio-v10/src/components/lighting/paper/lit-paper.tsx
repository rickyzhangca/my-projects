import { useAtomValue } from "jotai";
import { useEffect, useRef, useState } from "react";

import { deskLampAtom } from "@/context/atoms";

import { wakeLamp } from "../lamp/desk-lamp";
import { LAMP_SHADOW_ATTRIBUTE } from "../lamp/lamp-shadows";
import { startLazily } from "../lamp/start-lazily";
import { runLitSurface } from "../surface/lit-surface";
import { runNearDeskSurface } from "../surface/near-desk-surface";
import { laySheet, readSheetReceiverHeight } from "./lit-paper-sheet";
import {
  COVERED_PROMINENCE,
  PAPER_STOCKS,
  type PaperLightingProps,
  RELIEF,
  SHADOW_MARGIN,
} from "./lit-paper-stock";

/**
 * Lights a paper's grain and curl under the desk lamp with WebGPU. The canvas
 * covers its parent, the paper and its text, so the shading lands on the ink
 * as well; the parent is an isolated group so the shadow canvas can sit
 * behind the paper.
 */
const LitPaper = ({
  castsShadow = false,
  covered = false,
  hidden = false,
  kind,
  radius,
}: PaperLightingProps) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const coveredRef = useRef(covered);
  const glossRef = useRef<HTMLCanvasElement | null>(null);
  const shadowRef = useRef<HTMLCanvasElement | null>(null);
  const [isGlossReady, setGlossReady] = useState(false);
  const stock = PAPER_STOCKS[kind];
  const isPhotoOnly = !stock.shade && stock.gloss > 0;
  // Tucked coated prints keep their 2D shadow sprite but skip the WebGPU
  // gloss canvas until the folder opens.
  const shouldMountSurface = !(isPhotoOnly && covered);
  // Coated prints draw nothing past their edges but the antialiasing; the
  // curl's shadow around them would be a third of the canvas, empty.
  const margin = stock.shade ? SHADOW_MARGIN : 1;

  useEffect(() => {
    coveredRef.current = covered;
    if (!hidden) {
      wakeLamp();
    }
  }, [covered, hidden]);

  useEffect(() => {
    if (!shouldMountSurface) {
      setGlossReady(false);
      return;
    }
    const canvas = canvasRef.current;
    const gloss = glossRef.current;
    const element = (canvas ?? gloss)?.parentElement;
    if (!element) {
      return;
    }
    const { corner, curlLift, curlShare, seed } = laySheet(kind, element);

    const runSurface = element.closest("[data-card-stack-id]")
      ? runNearDeskSurface
      : runLitSurface;
    const readReceiverHeight = () => readSheetReceiverHeight(element);

    return runSurface({
      attach: async (signal) => {
        const { attachPaper } = await import("./paper-renderer");
        return await attachPaper(canvas, gloss, signal);
      },
      canvases: (stock.shade ? 1 : 0) + (stock.gloss > 0 ? 1 : 0),
      draw: (
        surface,
        { height, intensity, light, pixelScale, rig, shadows, width }
      ) =>
        surface.render({
          // In a closed folder nothing lifts it.
          curl: coveredRef.current ? 0 : curlLift,
          curlCorner: { x: corner.x * width, y: corner.y * height },
          curlRadius:
            curlShare *
            (stock.curl === "foot" ? height : Math.min(width, height)),
          gloss: stock.gloss,
          height,
          intensity,
          kind: stock.curl === "foot" ? "sticky" : "sheet",
          light,
          margin,
          pixelHeight: Math.round((height + margin * 2) * pixelScale),
          pixelWidth: Math.round((width + margin * 2) * pixelScale),
          radius,
          receiverZ: readReceiverHeight(),
          relief: RELIEF,
          rig,
          seed,
          shadows,
          texture: stock.texture,
          width,
        }),
      element,
      holdsEntrance: stock.shade,
      label: "Paper lighting",
      // Grain, curl and photo gloss are soft overlays while DOM text and
      // images stay native resolution; capping at 1x avoids Retina overdraw.
      maxPixelScale: 1,
      motionScale: 0.5,
      onReady: () => {
        if (isPhotoOnly) {
          setGlossReady(true);
        }
      },
      overhang: margin,
      prominence: () => (coveredRef.current ? COVERED_PROMINENCE : 1),
      receiverHeight: readReceiverHeight,
      warmOffscreen: stock.shade,
    });
  }, [isPhotoOnly, kind, margin, radius, shouldMountSurface, stock]);

  // Keep the shadow sprite mounted across reader projections: the lamp already
  // hides it while the caster is hidden or transforming, so returning papers
  // hand back to the warm bitmap on the landing frame with zero rebuild delay.
  useEffect(() => {
    const canvas = shadowRef.current;
    const caster = canvas?.parentElement?.querySelector<HTMLElement>(
      `:scope > [${LAMP_SHADOW_ATTRIBUTE}]`
    );
    if (!(castsShadow && canvas && caster)) {
      return;
    }
    return startLazily(
      () => import("../surface/lit-sprite"),
      ({ runLampSprite }) =>
        runLampSprite({ canvas, caster, inside: false, outline: { radius } }),
      "Lamp shadow"
    );
  }, [castsShadow, radius]);

  // Shaded paper is transparent until its first GPU draw; showing that
  // canvas from mount avoids replaying the reader-return fade on first sight.
  const visible = (stock.shade || isGlossReady) && !hidden;
  const style = {
    height: `calc(100% + ${margin * 2}px)`,
    left: -margin,
    opacity: visible ? 1 : 0,
    top: -margin,
    // Vanish at once when the paper starts to move; fade in as soon as it lands.
    transition: visible ? "opacity 0.14s ease-out" : "none",
    width: `calc(100% + ${margin * 2}px)`,
  };
  return (
    <>
      {castsShadow ? (
        // Behind the caster in the parent's isolated group.
        <canvas
          className="pointer-events-none absolute top-0 left-0 -z-10 opacity-0 will-change-[transform,opacity]"
          ref={shadowRef}
        />
      ) : null}
      {stock.shade ? (
        <canvas
          className="pointer-events-none absolute z-10"
          ref={canvasRef}
          style={style}
        />
      ) : null}
      {stock.gloss > 0 && shouldMountSurface ? (
        <canvas
          className="pointer-events-none absolute z-10"
          ref={glossRef}
          style={style}
        />
      ) : null}
    </>
  );
};

/** Paper grain and curl, drawn only while the desk lamp is on. */
export const PaperLighting = (props: PaperLightingProps) => {
  const isLampOn = useAtomValue(deskLampAtom);
  return isLampOn ? <LitPaper {...props} /> : null;
};
