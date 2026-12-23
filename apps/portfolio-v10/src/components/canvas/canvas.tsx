import { AnimatePresence, LayoutGroup } from "motion/react";
import { type HTMLAttributes, useMemo } from "react";
import { TransformComponent, TransformWrapper } from "react-zoom-pan-pinch";

import {
  LampDeskContext,
  useLampDesk,
} from "@/components/lighting/lamp/use-lamp-desk";
import {
  CanvasEntranceSettledContext,
  CanvasEnvironmentContext,
} from "@/context/canvas-layout";
import { useCoarsePointer } from "@/hooks/use-touch-input";
import {
  type CanvasLayout,
  DESKTOP_CANVAS_LAYOUT,
} from "@/lib/canvas/canvas-layout";
import type { CanvasItem } from "@/types/canvas";

import { renderCanvasChrome } from "./canvas-chrome";
import { renderDofOverlays } from "./canvas-dof";
import { useCanvasScene } from "./canvas-scene";
import { renderCanvasItems } from "./canvas-scene-view";

interface CanvasProps {
  initialItems: CanvasItem[];
  layout?: CanvasLayout;
}

/**
 * The scene is one screen in size and moves away as the camera pans, while
 * its items lie anywhere: Liquid Glass's picture of the page walks into it
 * even when its box is off the glass (the local change in `dom-snapshot.ts`).
 */
const GLASS_OVERFLOW_PROPS = {
  "data-glass-overflow": "",
} as HTMLAttributes<HTMLDivElement>;

export const Canvas = ({
  initialItems,
  layout = DESKTOP_CANVAS_LAYOUT,
}: CanvasProps) => {
  const isCoarsePointer = useCoarsePointer();
  const environment = useMemo(
    () => ({ isCoarsePointer, layout }),
    [isCoarsePointer, layout]
  );
  return (
    <CanvasEnvironmentContext.Provider value={environment}>
      <CanvasScene initialItems={initialItems} />
    </CanvasEnvironmentContext.Provider>
  );
};

const CanvasScene = ({ initialItems }: Pick<CanvasProps, "initialItems">) => {
  const scene = useCanvasScene(initialItems);
  const desk = useLampDesk(scene.isLampOn);
  const {
    activeItem,
    DocumentModals,
    entrance,
    handleLampShadowsCast,
    handleTransform,
    interaction,
    isCoarsePointer,
    isDragging,
    isLampOn,
    isNightEntrance,
    lightweight,
    lightingMode,
    lockAxisX,
    overlays,
    registerDofBackdrop,
    shadowHostRef,
    state,
    viewport,
  } = scene;
  return (
    <LayoutGroup>
      <div
        className="relative h-full w-full overflow-clip"
        data-desk-frame=""
        data-entrance={entrance === "done" ? undefined : entrance}
        data-entrance-night={
          isNightEntrance && entrance !== "done" ? "" : undefined
        }
        data-lightweight={lightweight ? "" : undefined}
        onPointerDownCapture={interaction.cancelPendingPan}
        onWheelCapture={interaction.cancelPendingPan}
        ref={viewport.containerRef}
      >
        <TransformWrapper
          centerOnInit={false}
          doubleClick={{ disabled: true, mode: "zoomIn" }}
          initialPositionX={state.viewportState.positionX}
          initialPositionY={state.viewportState.positionY}
          initialScale={1}
          limitToBounds={false}
          maxScale={3}
          minScale={0.3}
          onPanningStop={viewport.onStopped}
          onTransform={handleTransform}
          onZoomStop={viewport.onStopped}
          panning={{
            disabled: isDragging || interaction.isLocked,
            // A finger has no empty gutter to grab: swipes must pan from cards too.
            excluded: isCoarsePointer ? [] : ["no-pan"],
            lockAxisX,
            velocityDisabled: false,
          }}
          pinch={{ disabled: true }}
          ref={viewport.transformRef}
          wheel={{ disabled: true }}
        >
          {() => (
            <>
              {/* All the light falls on; day and night turn it as one. */}
              <div className="absolute inset-0" data-desk-scene="">
                {/* Unified z = 0 bare-desk shadow plane sits behind all cards. */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-0"
                  data-desk-shadow-host=""
                  ref={shadowHostRef}
                />
                <TransformComponent
                  contentClass="relative !w-full !h-full"
                  contentProps={GLASS_OVERFLOW_PROPS}
                  wrapperClass="relative z-10 !w-full !h-full !overflow-clip touch-none [&_img]:[-webkit-touch-callout:none]"
                >
                  <CanvasEntranceSettledContext.Provider
                    value={entrance === "done"}
                  >
                    <LampDeskContext.Provider value={desk}>
                      {renderCanvasItems(scene)}
                    </LampDeskContext.Provider>
                  </CanvasEntranceSettledContext.Provider>
                  <AnimatePresence>
                    {renderDofOverlays({
                      lightweight,
                      focusedItemId: state.focusedItemId,
                      isLampOn,
                      items: state.items,
                      lightingMode,
                      overlays,
                      registerDofBackdrop,
                      viewport,
                    })}
                  </AnimatePresence>
                </TransformComponent>
                {desk ? (
                  <desk.DeskLampRoom
                    onShadowsCast={handleLampShadowsCast}
                    shadowHostRef={shadowHostRef}
                  />
                ) : null}
              </div>
              {renderCanvasChrome(scene)}
            </>
          )}
        </TransformWrapper>
        {DocumentModals ? (
          <DocumentModals
            activeDocument={interaction.activeDocument}
            activeItem={activeItem}
            onClose={interaction.closeDocument}
          />
        ) : null}
      </div>
    </LayoutGroup>
  );
};
