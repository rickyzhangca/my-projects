import {
  COARSE_POINTER_QUERY,
  COMPACT_VIEWPORT_MAX_WIDTH_PX,
} from "@/lib/canvas/canvas-layout";
import {
  COLOR_SCHEME_STORAGE_KEY,
  DARK_SCHEME_QUERY,
  LAMP_START_ATTRIBUTE,
  NOCTURNE_START_ATTRIBUTE,
} from "@/lib/color-scheme";

export const CSS_LAYER_ORDER = "@layer theme, base, components, utilities;";

// The desk is client-only. Say which light it opens in before downloading or
// hydrating the app: the night's colours below, or the day's opening
// (first-desk.css). The real lamp takes over when its adapter is ready.
export const FIRST_PAINT = `(() => {
  const path = location.pathname.replace(/\\/$/, "");
  if ((path !== "" && path !== "/toronto") ||
      innerWidth < ${COMPACT_VIEWPORT_MAX_WIDTH_PX} || typeof navigator.gpu?.requestAdapter !== "function" ||
      matchMedia(${JSON.stringify(COARSE_POINTER_QUERY)}).matches ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) return;
  let scheme;
  try {
    scheme = JSON.parse(localStorage.getItem(${JSON.stringify(COLOR_SCHEME_STORAGE_KEY)}));
  } catch {
    // Invalid or blocked storage: use the system preference.
  }
  const dark = scheme === "dark" ||
    (scheme !== "light" && matchMedia(${JSON.stringify(DARK_SCHEME_QUERY)}).matches);
  const night = dark || new URLSearchParams(location.search).get("lighting") === "nocturne";
  document.documentElement.setAttribute(night
    ? ${JSON.stringify(NOCTURNE_START_ATTRIBUTE)}
    : ${JSON.stringify(LAMP_START_ATTRIBUTE)}, "");
  // Asked here, the GPU gets ready while the app still downloads: the probe
  // and the preloads (tools/finalize-build.ts) wait for the adapter, gpu.ts
  // takes the device. Moss World's quality switch needs a device of its own.
  globalThis.deskAdapter = navigator.gpu.requestAdapter().catch(() => null);
  if (!location.search.includes("moss-quality")) {
    globalThis.deskDevice = deskAdapter
      .then((adapter) => adapter?.requestDevice())
      .catch(() => undefined);
  }
})();`;

// A lit surface can subscribe before the room mounts and writes its mode.
// Keep the first-paint values above those provisional inline lamp values.
export const NOCTURNE_FIRST_PAINT_STYLE = `:root[${NOCTURNE_START_ATTRIBUTE}] {
  background-color: var(--background1, #080a0e);
  color-scheme: dark;
  --night: 1 !important;
  --night-surface: 1 !important;
  --night-ink: 1 !important;
}`;
