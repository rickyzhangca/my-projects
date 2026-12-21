import type { RefObject } from "react";
import { useEffect, useState } from "react";

// Whether a horizontal strip can still scroll toward each end.
export const useScrollEdges = (ref: RefObject<HTMLDivElement | null>) => {
  const [edges, setEdges] = useState({ left: false, right: false });

  useEffect(() => {
    const element = ref.current;
    const update = () => {
      if (element !== null) {
        const { clientWidth, scrollLeft, scrollWidth } = element;
        setEdges({
          left: scrollLeft > 0,
          right: scrollLeft + clientWidth < scrollWidth,
        });
      }
    };
    update();
    element?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    return () => {
      element?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [ref]);

  return edges;
};

// Scrolls one item over, snapping only for the length of the smooth scroll.
export const scrollByItem = (element: HTMLDivElement, direction: -1 | 1) => {
  // The strip's gap-2 is 8px.
  const step = (element.firstElementChild?.clientWidth ?? 0) + 8;
  element.style.scrollSnapType = "x mandatory";
  element.style.scrollBehavior = "smooth";
  element.scrollTo({ left: element.scrollLeft + direction * step });
  setTimeout(() => {
    element.style.scrollSnapType = "none";
    element.style.scrollBehavior = "auto";
  }, 500);
};
