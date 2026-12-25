import { PAINTED } from "./map-coords";
import type { Viewer } from "./map-coords";
import type { TileIndex } from "./tile-index";

// Tiles that failed are asked for again after this long, then twice as long, and so on up to the most; and at once
// when the network comes back.
const RETRY_MS = 5000;
const MAX_RETRY_MS = 60_000;

/** Asks again for painted tiles that failed, and their parts of the index. */
export const retryFailed = (viewer: () => Viewer, index: TileIndex) => {
  let wait = RETRY_MS;
  let timer = 0;
  let last = -Infinity;
  const retry = () => {
    index.forgetFailed();
    if (!timer) {
      return;
    }
    window.clearTimeout(timer);
    timer = 0;
    last = performance.now();
    // All in view: the others come from the browser's cache and stay up meanwhile. (Not refreshTiles with the failed
    // ones' ids: MapLibre 6.20 then draws them before they have anything to draw, and throws every frame.)
    // (No style: the WebGL context is lost. Every tile is asked for again when it's back.)
    const hasStyle = Boolean(viewer().style);
    if (hasStyle) {
      viewer().refreshTiles(PAINTED);
    }
  };
  const online = () => {
    wait = RETRY_MS;
    retry();
  };
  window.addEventListener("online", online);
  return {
    failed: () => {
      if (timer) {
        return;
      }
      // (A new problem, not the last one going on.)
      if (performance.now() - last > 2 * MAX_RETRY_MS) {
        wait = RETRY_MS;
      }
      timer = window.setTimeout(retry, wait);
      wait = Math.min(MAX_RETRY_MS, wait * 2);
    },
    stop: () => {
      window.clearTimeout(timer);
      window.removeEventListener("online", online);
    },
  };
};
