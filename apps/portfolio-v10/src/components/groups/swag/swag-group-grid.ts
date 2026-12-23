"use no memo";

import { useAtomValue } from "jotai";
import { useRef } from "react";

import { fanConfigAtom } from "@/context/atoms";
import { useCanvasEnvironment } from "@/context/canvas-layout";

import { useSwagFlight } from "./swag-group-flight";
import { useSwagRelaxation } from "./swag-group-relaxation";
import { useSwagRipple } from "./swag-group-ripple";
import { useSwagStacking } from "./swag-group-stacking";
import { useSwagVisibility } from "./swag-group-visibility";

/**
 * The fanned-out grid of swags: where each settles, the ripple through it,
 * each sticker's flight from behind the cover, which rows are on screen and
 * how the stickers stack.
 */
export const useSwagGrid = ({
  coverWidth,
  isExpanded,
  scale,
  swagCount,
}: {
  coverWidth: number;
  isExpanded: boolean;
  scale: number;
  swagCount: number;
}) => {
  const itemsContainerRef = useRef<HTMLDivElement | null>(null);
  const fanConfig = useAtomValue(fanConfigAtom);
  const { layout } = useCanvasEnvironment();
  const swagLayout = layout.swag;
  const isDesktop = !layout.compact;

  const { expandedPositions, physicsReady } = useSwagRelaxation({
    coverWidth,
    fanConfig,
    isDesktop,
    isExpanded,
    swagCount,
    swagLayout,
  });
  const ripple = useSwagRipple(
    isExpanded,
    isDesktop,
    physicsReady,
    expandedPositions
  );

  const flight = useSwagFlight({
    coverWidth,
    expandedPositions,
    fanConfig,
    isExpanded,
    scale,
    swagCount,
    swagLayout,
  });
  const visibleBelowFold = useSwagVisibility(
    isExpanded,
    swagCount,
    (flight.maxVisibleRow + 1) * swagLayout.columns,
    itemsContainerRef
  );
  const applyStickerZ = useSwagStacking(
    isExpanded,
    swagCount,
    flight.getStickerTiming,
    itemsContainerRef
  );

  return {
    applyStickerZ,
    flight,
    isDesktop,
    itemsContainerRef,
    ripple,
    swagLayout,
    visibleBelowFold,
  };
};
