import { fromViewZoom, lngLat, mapPx, toViewZoom } from "./map-coords";
import type { Viewer } from "./map-coords";
import type { TileIndex } from "./tile-index";
import { formatHash, readHash } from "./view-hash";
import type { ViewState } from "./view-hash";

/** The view as world px of the centre and a zoom (1 = whole world across the window), as links have it. */
export const getView = (viewer: Viewer, index: TileIndex): ViewState => {
  const [x, y] = mapPx(index.meta.world, viewer.getCenter());
  return {
    x,
    y,
    z: toViewZoom(viewer.getZoom(), viewer.getCanvas().clientWidth),
  };
};

export const setView = (
  viewer: Viewer,
  index: TileIndex,
  { x, y, z }: ViewState
) => {
  viewer.jumpTo({
    center: lngLat(index.meta.world, x, y),
    zoom: fromViewZoom(z, viewer.getCanvas().clientWidth),
  });
};

/** Keeps the URL hash on the current view (replaceState, so history isn't flooded). */
export const syncHash = (viewer: Viewer, index: TileIndex): (() => void) => {
  // A moment after the view stops: a trackpad's zoom ends a move every event, and Safari throws after ~100
  // replaceStates in a few seconds.
  let timer = 0;
  const write = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      if (viewer.getCanvas().clientWidth > 1) {
        history.replaceState(
          null,
          "",
          formatHash(getView(viewer, index), index.meta)
        );
      }
    }, 250);
  };
  const onHashChange = () => {
    const view = readHash(undefined, index.meta);
    if (view) {
      setView(viewer, index, view);
    }
  };
  viewer.on("moveend", write);
  window.addEventListener("hashchange", onHashChange);
  return () => {
    viewer.off("moveend", write);
    window.clearTimeout(timer);
    window.removeEventListener("hashchange", onHashChange);
  };
};
