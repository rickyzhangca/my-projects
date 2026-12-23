import { useAtomValue } from "jotai";
import { lazy, Suspense, useCallback, useEffect, useState } from "react";

import type { StreetmapCardContent } from "@/cards/registry";
import { LAMP_LIFT } from "@/components/lighting/lamp/lamp-shadows";
import { MapLighting } from "@/components/lighting/map/lit-map";
import { deskLampAtom } from "@/context/atoms";
import { useCanvasEnvironment } from "@/context/canvas-layout";
import { whenPageIdle } from "@/hooks/page-idle";
import { hoverOnly } from "@/hooks/use-touch-input";
import { FOLD_PARAMS, PANEL_HEIGHT, PANEL_WIDTH } from "@/lib/map/map-fold";
import { tw } from "@/lib/utils";

import { StreetmapCoverFace } from "./streetmap-cover-face";

const loadSheet = () => import("./streetmap-sheet");
const StreetmapSheet = lazy(() =>
  loadSheet().then((module) => ({ default: module.StreetmapSheet }))
);

/** How long the folded sheet fades out over the lit cover once shut. */
const SHEET_RETIRE_MS = 160;

interface StreetmapCardProps {
  content: StreetmapCardContent;
  isFocused?: boolean;
}

/**
 * A folded street map of Tiny Toronto. On the desk it is its cover; focused,
 * it lifts, unfolds into a live map that drags and zooms, and folds back
 * down when let go.
 */
export const StreetmapCard = ({
  content,
  isFocused = false,
}: StreetmapCardProps) => {
  const isLampOn = useAtomValue(deskLampAtom);
  const { layout } = useCanvasEnvironment();
  // Square on a desk; a little askew in a phone's single column.
  const tilt = layout.compact ? FOLD_PARAMS.restTilt : 0;
  const [isUnfolding, setUnfolding] = useState(false);
  const [isSheetReady, setSheetReady] = useState(false);
  const [isRetiring, setRetiring] = useState(false);
  // Mounted from the moment it is focused until it has folded back down.
  if (isFocused && !isUnfolding) {
    setUnfolding(true);
  }
  // Reopened while fading out: the sheet takes over again where it lies.
  if (isFocused && isRetiring) {
    setRetiring(false);
    setSheetReady(true);
  }

  useEffect(() => {
    if (!isRetiring) {
      return;
    }
    const timeout = window.setTimeout(() => {
      setRetiring(false);
      setUnfolding(false);
    }, SHEET_RETIRE_MS);
    return () => window.clearTimeout(timeout);
  }, [isRetiring]);

  useEffect(() => {
    let cancelled = false;
    whenPageIdle()
      .then(() => (cancelled ? undefined : loadSheet()))
      .catch(() => {
        // Retried when the map is opened.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const prefetch = useCallback(() => {
    loadSheet().then(
      (module) => module.prefetchStreetmap(content, layout.compact),
      () => {
        // Retried when the map is opened.
      }
    );
  }, [content, layout.compact]);
  const handleReady = useCallback(() => setSheetReady(true), []);
  // Landing (or shut), the sheet fades out over the lit cover now under it:
  // swapped in one frame, the cover's lamp light and shadow popped in.
  const handleClosed = useCallback(() => {
    setSheetReady(false);
    setRetiring(true);
  }, []);

  return (
    <div
      className="relative"
      onFocus={prefetch}
      onPointerEnter={hoverOnly(prefetch)}
      style={{ height: PANEL_HEIGHT, width: PANEL_WIDTH }}
    >
      {/*
       * The cover stays mounted under the open sheet, only hidden, so its lit
       * surface stays warm: remounted on close, it showed the unlit cover at
       * full brightness until the lamp's first frame faded in, then dimmed.
       */}
      <div
        aria-hidden={isSheetReady || undefined}
        className={tw(
          "absolute inset-0",
          isSheetReady && "invisible",
          !isLampOn &&
            "[filter:drop-shadow(0_0.5px_0.75px_rgba(20,14,8,0.28))_drop-shadow(0_5px_9px_rgba(20,14,8,0.14))] transition-[filter] duration-200 hover:[filter:drop-shadow(0_1px_1px_rgba(20,14,8,0.22))_drop-shadow(0_10px_16px_rgba(20,14,8,0.2))]"
        )}
        data-lamp-contact={isLampOn && !isSheetReady ? "" : undefined}
        data-lamp-shadow={
          isLampOn && !isSheetReady ? LAMP_LIFT.card : undefined
        }
        style={{ transform: `rotate(${tilt}deg)` }}
      >
        <StreetmapCoverFace content={content} />
        <MapLighting />
      </div>
      {isUnfolding ? (
        <div
          className={tw(
            "pointer-events-none absolute inset-0 transition-opacity ease-out",
            isRetiring && "opacity-0 [&_*]:!pointer-events-none"
          )}
          style={{ transitionDuration: `${SHEET_RETIRE_MS}ms` }}
        >
          <Suspense fallback={null}>
            <StreetmapSheet
              compact={layout.compact}
              content={content}
              lampOn={isLampOn}
              onClosed={handleClosed}
              onClosing={handleClosed}
              onReady={handleReady}
              open={isFocused}
              tilt={tilt}
            />
          </Suspense>
        </div>
      ) : null}
    </div>
  );
};
