"use no memo";

import { useCallback, useEffect, useState } from "react";

import { LAMP_START_ATTRIBUTE } from "@/lib/color-scheme";

/** Past the placeholder's 300ms fade-out, and the last of the first dusk. */
const LOADER_EXIT_MS = 500;

export function useRootLoader() {
  // The placeholder stays until the canvas starts its entrance, then fades.
  const [loader, setLoader] = useState<"shown" | "leaving" | "gone">("shown");

  const handleCanvasEntrance = useCallback(() => {
    setLoader((current) => (current === "shown" ? "leaving" : current));
  }, []);

  useEffect(() => {
    if (loader !== "leaving") {
      return;
    }
    const timer = setTimeout(() => {
      setLoader("gone");
      // The lamp room lights the desk from here on.
      document.documentElement.removeAttribute(LAMP_START_ATTRIBUTE);
    }, LOADER_EXIT_MS);
    return () => clearTimeout(timer);
  }, [loader]);

  return { handleCanvasEntrance, loader };
}
