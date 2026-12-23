// Preserve the original group's React Compiler bailout across its split hooks.
"use no memo";

import { useSetAtom } from "jotai";
import { motion } from "motion/react";
import { useCallback, useMemo, useRef, useState } from "react";

import { RenderCard } from "@/cards/render-card";
import { warmMossWorld } from "@/components/moss-world/load-moss-world";
import { planeClearanceAtom } from "@/context/atoms";
import { useDraggable } from "@/hooks/draggable/use-draggable";
import { useTogglePress } from "@/hooks/use-toggle-press";
import {
  KEEP_TRANSFORM_ON_MAIN_THREAD,
  REPULSION_TRANSITION,
  SPRING_PRESETS,
  TRANSITIONS,
} from "@/lib/animation/animation";
import { tw } from "@/lib/utils";

import { usePlaneLaunch } from "./fun-project-group-launch";
import type { FunProjectGroupProps } from "./fun-project-group-types";
import { usePlaneFlick } from "./use-plane-flick";
import { usePlaneVariantMorph } from "./use-plane-variant-morph";

export const FunProjectGroup = ({
  item,
  scale,
  dragDisabled,
  repulsionOffset,
  repulsionTransition = REPULSION_TRANSITION,
  onBringToFront,
  onPositionUpdate,
  onDragStart,
  onDragEnd,
  onCardHeightMeasured,
  setRootRef,
}: FunProjectGroupProps) => {
  const cardButtonRef = useRef<HTMLDivElement>(null);
  const [measuredHeight, setMeasuredHeight] = useState<number | undefined>(
    item.card.size.height
  );
  const setPlaneClearance = useSetAtom(planeClearanceAtom);
  const { openFirstStation, planeLaunch, throwPlane } = usePlaneLaunch(
    cardButtonRef,
    onBringToFront
  );
  const handleMorphChange = usePlaneVariantMorph(
    item.id,
    cardButtonRef,
    onBringToFront
  );
  const handleDragThreshold = useCallback(() => {
    setPlaneClearance((current) =>
      current?.kind === "hover" ? null : current
    );
    onBringToFront();
  }, [onBringToFront, setPlaneClearance]);

  const cardWithSize = useMemo(
    () => ({
      ...item.card,
      size: {
        ...item.card.size,
        height: measuredHeight ?? item.card.size.height,
      },
    }),
    [item.card, measuredHeight]
  );

  const togglePress = useTogglePress(openFirstStation);
  const flick = usePlaneFlick(throwPlane);
  const { isDragging, isDragged, handleMouseDown, currentPosition } =
    useDraggable({
      position: item.position,
      scale,
      disabled: dragDisabled,
      onDragStart,
      onDragThreshold: handleDragThreshold,
      onDragEnd: (finalPosition) => {
        onPositionUpdate(finalPosition);
        onDragEnd?.();
      },
    });

  const handleCardMeasure = useCallback(
    (height: number) => {
      if (measuredHeight !== height) {
        setMeasuredHeight(height);
        onCardHeightMeasured?.(item.card.id, height);
      }
    },
    [measuredHeight, onCardHeightMeasured, item.card.id]
  );

  return (
    <motion.div
      animate={{
        x: repulsionOffset.x,
        y: repulsionOffset.y,
      }}
      className={tw(
        "absolute top-0 left-0 will-change-transform select-none",
        !dragDisabled && "cursor-grab",
        isDragging && "cursor-grabbing"
      )}
      data-lamp-dragging={isDragged ? "" : undefined}
      onMouseDown={handleMouseDown}
      onTouchStart={handleMouseDown}
      ref={setRootRef}
      style={{ zIndex: item.zIndex }}
      transformTemplate={KEEP_TRANSFORM_ON_MAIN_THREAD}
      transition={{
        opacity: TRANSITIONS.opacity,
        x: repulsionTransition,
        y: repulsionTransition,
      }}
    >
      <motion.div
        animate={{
          x: currentPosition.x,
          y: currentPosition.y,
        }}
        className="absolute top-0 left-0 will-change-transform"
        initial={false}
        transition={isDragging ? TRANSITIONS.none : SPRING_PRESETS.quick}
      >
        <motion.div
          aria-label="Toggle fun projects"
          className="absolute top-0 left-0"
          data-desk-face=""
          onKeyDown={togglePress.onKeyDown}
          onPointerCancel={() => {
            togglePress.onPointerCancel();
            flick.onPointerCancel();
          }}
          onPointerDown={(event) => {
            togglePress.onPointerDown(event);
            flick.onPointerDown(event);
          }}
          onPointerMove={flick.onPointerMove}
          onPointerUp={(event) => {
            togglePress.onPointerUp(event);
            flick.onPointerUp(event);
          }}
          ref={cardButtonRef}
          role="button"
          style={{
            // The plane's own shaped hit area takes the pointer; the button's
            // rectangle would otherwise catch the empty corners around it.
            pointerEvents: "none",
            zIndex: 0,
          }}
          tabIndex={0}
        >
          <RenderCard
            canvasScale={scale}
            card={cardWithSize}
            launchPower={planeLaunch.power}
            launchTick={planeLaunch.tick}
            onMeasure={handleCardMeasure}
            onMorphChange={handleMorphChange}
            onWarmProjects={warmMossWorld}
          />
        </motion.div>
      </motion.div>
    </motion.div>
  );
};
