import { useSyncExternalStore } from "react";

import { getTimelineGeometry } from "@/lib/time-machine/time-machine";
import { getPageLayout } from "@/lib/time-machine/time-machine-page";

import { getScreenshot, type PortfolioVersion } from "./versions";

const DARK = "(prefers-color-scheme: dark)";
const isDarkSystem = () => window.matchMedia?.(DARK).matches ?? false;
const subscribe = (onChange: () => void) => {
  const query = window.matchMedia?.(DARK);
  query?.addEventListener?.("change", onChange);
  return () => query?.removeEventListener?.("change", onChange);
};

/** The system's scheme, which the old pages follow, not this site's own. */
export const useDarkSystem = () =>
  useSyncExternalStore(subscribe, isDarkSystem, () => false);

/** The screenshot its window has at the browser's present size. */
export const getScreenshotNow = (version: PortfolioVersion) => {
  const { window: size } = getTimelineGeometry(
    { height: window.innerHeight, width: window.innerWidth },
    1
  );
  return getScreenshot(version, getPageLayout(size).width, isDarkSystem());
};
