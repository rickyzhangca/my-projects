import { type PointerEvent, useEffect, useRef, useState } from "react";

const STILL = 80; // ms in one place: the card has grown to its size

/**
 * Whether the mouse is over a card's icon, still or moving, from when the card has settled. The
 * card grows out of the icon that was clicked, so the mouse is often there from the start, and the
 * browser may not report it entering an element that grew under it: asked for once, then.
 */
export function useHover<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [settled, setSettled] = useState(false);
  const [over, setOver] = useState(false);
  useEffect(() => {
    let frame = 0;
    let since = performance.now();
    let last = new DOMRect();
    const look = () => {
      const now = ref.current?.getBoundingClientRect() ?? last;
      const moved = Math.max(
        Math.abs(now.x - last.x),
        Math.abs(now.y - last.y),
        Math.abs(now.width - last.width)
      );
      if (moved > 0.5) {
        since = performance.now();
        last = now;
      } else if (performance.now() - since > STILL) {
        const mouse = matchMedia("(hover: hover)").matches;
        setOver(mouse && Boolean(ref.current?.matches(":hover")));
        setSettled(true);
        return;
      }
      frame = requestAnimationFrame(look);
    };
    frame = requestAnimationFrame(look);
    return () => cancelAnimationFrame(frame);
  }, []);
  const follow = (is: boolean) => (e: PointerEvent) => {
    if (e.pointerType === "mouse") setOver(is);
  };
  return {
    ref,
    hovered: settled && over,
    handlers: {
      onPointerEnter: follow(true),
      onPointerMove: follow(true),
      onPointerLeave: follow(false),
    },
  };
}
