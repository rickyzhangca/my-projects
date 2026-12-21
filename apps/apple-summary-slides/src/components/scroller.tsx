import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";

import { tw } from "@/lib/tw";

interface ScrollerProps {
  onScroll: () => void;
  side: "left" | "right";
}

// The arrow and fade at one end of a strip that can scroll further that way.
export const Scroller = ({ side, onScroll }: ScrollerProps) => (
  <>
    <button
      aria-label={side === "left" ? "Scroll back" : "Scroll forward"}
      className={tw(
        "absolute top-1/2 z-30 hidden -translate-y-1/2 cursor-pointer rounded-full border border-zinc-300 bg-zinc-100 p-2 shadow-lg hover:bg-zinc-200 active:bg-zinc-100 sm:flex",
        side === "left" ? "left-2" : "right-2"
      )}
      onClick={(event) => {
        event.stopPropagation();
        onScroll();
      }}
      type="button"
    >
      {side === "left" ? (
        <ChevronLeftIcon className="size-5" />
      ) : (
        <ChevronRightIcon className="size-5" />
      )}
    </button>
    <div
      className={tw(
        "absolute inset-y-0 z-20 hidden w-16 sm:flex",
        side === "left"
          ? "left-0 bg-linear-to-r from-zinc-100/60 to-transparent"
          : "right-0 bg-linear-to-l from-zinc-100/60 to-transparent"
      )}
    />
  </>
);
