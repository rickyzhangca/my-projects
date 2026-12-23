import { useAtomValue } from "jotai";
import { type ReactNode, useEffect, useState } from "react";

import { timecarLeavingAtom } from "@/context/atoms";
import { tw } from "@/lib/utils";

/** As long as `.canvas-control` takes to fade (motion.css), and a frame. */
const LEAVE_MS = 440;

interface CanvasToolbarFrameProps {
  children: ReactNode;
  hidden: boolean;
  inert: boolean;
  /** Back from the map, the tools wait for it to clear their corner. */
  isMapReturn: boolean;
  isTimeMachineOpen: boolean;
}

/**
 * Holds the desk's tools. They fade from the click on the toy car, not from
 * when the time machine opens, which is up to a second later; and they are
 * taken out only once they have faded.
 */
export const CanvasToolbarFrame = ({
  children,
  hidden,
  inert,
  isMapReturn,
  isTimeMachineOpen,
}: CanvasToolbarFrameProps) => {
  const isCarLeaving = useAtomValue(timecarLeavingAtom);
  const isLeaving = isCarLeaving || isTimeMachineOpen;
  const [hasFaded, setFaded] = useState(false);
  if (!isLeaving && hasFaded) {
    setFaded(false);
  }
  useEffect(() => {
    if (!isLeaving) {
      return;
    }
    const timer = window.setTimeout(() => setFaded(true), LEAVE_MS);
    return () => window.clearTimeout(timer);
  }, [isLeaving]);
  const isHidden = hidden || isLeaving;
  return (
    <div
      className={tw(
        "canvas-entrance-chrome relative z-50",
        isHidden && "pointer-events-none",
        // The camera flies over the desk: glass measured mid-flight would
        // redraw itself as large as it looks up close.
        isTimeMachineOpen &&
          hasFaded &&
          "invisible [&_[data-glass-host]]:hidden"
      )}
      data-controls-hidden={isHidden ? "" : undefined}
      data-controls-leaving={isLeaving ? "" : undefined}
      data-glass-still={isLeaving ? "" : undefined}
      data-controls-map-return={!isHidden && isMapReturn ? "" : undefined}
      inert={inert || isLeaving}
    >
      {children}
    </div>
  );
};
