import { useEffect, useRef } from "react";

interface UseOutsideClickOptions {
  isActive: boolean;
  onClickOutside: () => void;
  getElement?: () => HTMLElement | null | undefined;
  excludedSelectors?: string[];
  /** Whether a press inside the element lands on nothing that answers it. */
  isBlank?: (event: MouseEvent) => boolean;
  moveThreshold?: number;
}

/** A mouse often slides while it clicks; that quick, it is not a drag. */
const SLIP_MS = 300;
const SLIP_PX = 24;

const DEFAULT_EXCLUDED_SELECTORS = ["[data-no-collapse]"];

/**
 * Hook to detect clicks outside an element while filtering out drag gestures.
 * Uses pointer events for consistent cross-device behavior. A press whose
 * release never came through (cancelled, or the window lost focus) is judged
 * by the click the browser still sends.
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
  /** Whether the click to come has already been answered, or must not be. */
  const isClickSettledRef = useRef(false);
  const lastPressRef = useRef({ clientX: 0, clientY: 0 });

  useEffect(() => {
    if (!isActive) {
      return;
    }

    const lands = (event: MouseEvent, target: Element) =>
      !excludedSelectors.some((selector) => target.closest(selector)) &&
      (!getElement?.()?.contains(target) || !!isBlank?.(event));

    const onPointerDown = (event: PointerEvent) => {
      isClickSettledRef.current = false;
      lastPressRef.current = { clientX: event.clientX, clientY: event.clientY };
      if (event.button !== 0) {
        pointerDownRef.current = null;
        return;
      }

      const { target } = event;
      if (!(target instanceof Element)) {
        return;
      }

      pointerDownRef.current = {
        clientX: event.clientX,
        clientY: event.clientY,
        startedOutside: lands(event, target),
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
      isClickSettledRef.current = true;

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

    const onClick = (event: MouseEvent) => {
      const { target } = event;
      const isSettled = isClickSettledRef.current;
      const { clientX, clientY } = lastPressRef.current;
      isClickSettledRef.current = false;
      // A key's click has no detail: Enter on something is not a press outside.
      if (
        !isSettled &&
        event.detail > 0 &&
        Math.hypot(event.clientX - clientX, event.clientY - clientY) <
          SLIP_PX &&
        target instanceof Element &&
        lands(event, target)
      ) {
        onClickOutside();
      }
    };

    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("click", onClick, true);
    window.addEventListener("pointermove", measureTravel, true);
    window.addEventListener("pointerup", onPointerUp, true);
    window.addEventListener("pointercancel", onPointerCancel, true);
    window.addEventListener("blur", onPointerCancel);

    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("click", onClick, true);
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
