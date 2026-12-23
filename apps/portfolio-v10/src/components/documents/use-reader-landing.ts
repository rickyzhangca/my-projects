import { useCallback, useEffect, useState } from "react";

/** How long the sheet takes to cover the desk; the spring's tail is unseen. */
const LANDING_MS = 700;

const LANDING_CLASS = {
  flying: "reader-text-landing",
  landed: "reader-text-landed",
  open: undefined,
};

/**
 * Keeps an opening article's text on the sheet it flies in on (reader.css).
 * Flying only as a card opens: a page loaded by its address shows at once, and
 * a later layout change (a resized window) must not clip the text being read.
 * A timer ends it, since an interrupted animation never reports its end.
 */
export function useReaderLanding() {
  const [landing, setLanding] = useState<keyof typeof LANDING_CLASS | null>(
    null
  );
  const startLanding = useCallback(
    () => setLanding((now) => now ?? "flying"),
    []
  );
  useEffect(() => {
    const timer = setTimeout(
      () => setLanding((now) => (now === "flying" ? "landed" : "open")),
      LANDING_MS
    );
    return () => clearTimeout(timer);
  }, []);
  return {
    landingClass: landing ? LANDING_CLASS[landing] : undefined,
    startLanding,
  };
}
