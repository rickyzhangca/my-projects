import { useEffect, useState } from "react";

// True on a screen too narrow for the sidebar beside the page (Tailwind's md breakpoint).
const NARROW = "(max-width: 767px)";
export function useNarrow() {
  const [narrow, setNarrow] = useState(() => matchMedia(NARROW).matches);
  useEffect(() => {
    const q = matchMedia(NARROW);
    const on = () => setNarrow(q.matches);
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return narrow;
}
