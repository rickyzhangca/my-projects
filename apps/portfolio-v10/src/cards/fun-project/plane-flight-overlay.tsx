import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

import { HOVER_LOCAL_POSE, REST_LOCAL_POSE } from "@/lib/plane/plane-flight";

import { createFlightDirector } from "./plane-flight-director";
import { PlaneFlightFallback } from "./plane-flight-overlay-fallback";
import { measureElementCenter } from "./plane-flight-overlay-support";
import type { PlaneFlightOverlayProps } from "./plane-flight-overlay-types";
import { runPlaneFlight } from "./plane-flight-run";

export type {
  PlaneFlightMode,
  PlaneFlightOverlayProps,
} from "./plane-flight-overlay-types";

// Full-viewport portal for the plane's trip to Moss World and back.
export const PlaneFlightOverlay = ({
  initialPose = HOVER_LOCAL_POSE,
  mode,
  onAttached,
  onComplete,
  originRef,
  overlayRootRef,
  power = 0,
  scale,
  startPoint,
  useGpu,
  variant,
}: PlaneFlightOverlayProps) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const domPlaneRef = useRef<HTMLDivElement | null>(null);
  const domShadowRef = useRef<HTMLDivElement | null>(null);
  // Outlives a restarted effect: a change of light mid-air keeps the flight.
  const directorRef = useRef<ReturnType<typeof createFlightDirector> | null>(
    null
  );
  const onAttachedRef = useRef(onAttached);
  onAttachedRef.current = onAttached;
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const measureTarget = () =>
      measureElementCenter(originRef.current, startPoint);
    directorRef.current ??= createFlightDirector({
      initialPose: useGpu ? initialPose : REST_LOCAL_POSE,
      measureTarget,
      mode,
      power,
      scale,
      startPoint: () => (useGpu ? startPoint : measureTarget()),
    });
    return runPlaneFlight({
      canvas: canvasRef.current,
      director: directorRef.current,
      getPlane: () => domPlaneRef.current,
      getRoot: () => rootRef.current,
      getShadow: () => domShadowRef.current,
      onAttached: () => onAttachedRef.current?.(),
      onComplete: (landed) => onCompleteRef.current(landed),
      origin: originRef.current,
      scale,
      useGpu,
      variant,
    });
  }, [initialPose, mode, originRef, power, scale, startPoint, useGpu, variant]);

  if (typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[60] overflow-hidden"
      data-plane-flight-overlay={mode}
      ref={(node) => {
        rootRef.current = node;
        if (overlayRootRef) {
          overlayRootRef.current = node;
        }
      }}
    >
      {useGpu ? (
        <canvas
          className="block h-full w-full"
          data-glass-skip=""
          ref={canvasRef}
        />
      ) : null}

      <PlaneFlightFallback
        planeRef={domPlaneRef}
        shadowRef={domShadowRef}
        variant={variant}
      />
    </div>,
    document.body
  );
};
