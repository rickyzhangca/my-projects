import { useEffect, useRef } from "react";

interface UseOutsideClickOptions {
  isActive: boolean;
  onClickOutside: () => void;
  getElement?: () => HTMLElement | null | undefined;
  excludedSelectors?: string[];
  /** Whether a press inside the element lands on nothing that answers it. */
  isBlank?: (event: PointerEvent) => boolean;
  moveThreshold?: number;
}

/** A mouse often slides while it clicks; that quick, it is not a drag. */
const SLIP_MS = 300;
const SLIP_PX = 24;

const DEFAULT_EXCLUDED_SELECTORS = ["[data-no-collapse]"];

/**
 * Hook to detect clicks outside an element while filtering out drag gestures.
 * Uses pointer events for consistent cross-device behavior.
 */
export const useOutsideClick = ({
  isActive,
  onClickOutside,
  getElement,
  excludedSelectors = DEFAULT_EXCLUDED_SELECTORS,
  isBlank,
  moveThreshold = 6,
}: UseOutsideClickOptions) => {
  const pointerDownRef = useRef<{
    clientX: number;
    clientY: number;
    startedOutside: boolean;
    pointerId: number;
    pressedAt: number;
    /** The furthest it has been from where it was pressed. */
    travel: number;
  } | null>(null);

  useEffect(() => {
    if (!isActive) {
      return;
    }

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0) {
        pointerDownRef.current = null;
        return;
      }

      const { target } = event;
      if (!(target instanceof Element)) {
        return;
      }

      // Check if target matches any excluded selectors
      const isExcluded = excludedSelectors.some((selector) =>
        target.closest(selector)
      );
      if (isExcluded) {
        pointerDownRef.current = null;
        return;
      }

      pointerDownRef.current = {
        clientX: event.clientX,
        clientY: event.clientY,
        startedOutside: !getElement?.()?.contains(target) || !!isBlank?.(event),
        pointerId: event.pointerId,
        pressedAt: event.timeStamp,
        travel: 0,
      };
    };

    const measureTravel = (event: PointerEvent) => {
      const start = pointerDownRef.current;
      if (start?.pointerId === event.pointerId) {
        start.travel = Math.max(
          start.travel,
          Math.hypot(
            event.clientX - start.clientX,
            event.clientY - start.clientY
          )
        );
      }
    };
    const onPointerCancel = () => {
      pointerDownRef.current = null;
    };
    const onPointerUp = (event: PointerEvent) => {
      const start = pointerDownRef.current;
      if (!start || start.pointerId !== event.pointerId) {
        return;
      }
      measureTravel(event);
      pointerDownRef.current = null;

      const isSlip =
        event.pointerType === "mouse" &&
        event.timeStamp - start.pressedAt < SLIP_MS;
      if (
        start.startedOutside &&
        start.travel <
          (isSlip ? Math.max(SLIP_PX, moveThreshold) : moveThreshold)
      ) {
        onClickOutside();
      }
    };

    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("pointermove", measureTravel, true);
    window.addEventListener("pointerup", onPointerUp, true);
    window.addEventListener("pointercancel", onPointerCancel, true);
    window.addEventListener("blur", onPointerCancel);

    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("pointermove", measureTravel, true);
      window.removeEventListener("pointerup", onPointerUp, true);
      window.removeEventListener("pointercancel", onPointerCancel, true);
      window.removeEventListener("blur", onPointerCancel);
      pointerDownRef.current = null;
    };
  }, [
    isActive,
    onClickOutside,
    getElement,
    excludedSelectors,
    isBlank,
    moveThreshold,
  ]);
};
