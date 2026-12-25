import { useEffect, useRef, useState } from "react";

import { Basemap } from "@/lib/basemap";
import { createViewer } from "@/lib/map";
import type { Viewer } from "@/lib/map-coords";
import { syncHash } from "@/lib/map-hash";
import type { TileIndex } from "@/lib/tile-index";

interface Props {
  index: TileIndex;
  onViewer: (viewer: Viewer | null) => void;
  basemap: boolean;
}

// Things that wait for the first painted tile (so they don't compete with the first view's), or this long at most.
const AFTER_FIRST_TILE_MS = 700;

/** The map canvas. MapLibre owns the element; React only mounts and tears it down. */
export const MapView = ({ index, onViewer, basemap }: Props) => {
  const ref = useRef<HTMLDivElement>(null);
  const [viewer, setViewer] = useState<Viewer | null>(null);
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) {
      throw new Error("No element for the map");
    }
    let alive = true;
    const settle = () => {
      if (!alive) {
        return;
      }
      setSettled(true);
      // The deepest levels of the tile index (~1.2 MB) wait until the first view's tiles are in.
      index.loadAll();
    };
    const timer = window.setTimeout(settle, AFTER_FIRST_TILE_MS);
    const { viewer: map, remove } = createViewer(element, index, () => {
      window.clearTimeout(timer);
      settle();
    });
    const unsync = syncHash(map, index);
    // (In dev, for poking at it from the console.)
    if (import.meta.env.DEV) {
      Object.assign(window, { viewer: map });
    }
    // Layers can be added once the style is in (always a frame after the map is made: it loads asynchronously).
    map.once("style.load", () => {
      if (!alive) {
        return;
      }
      onViewer(map);
      setViewer(map);
    });
    return () => {
      alive = false;
      window.clearTimeout(timer);
      onViewer(null);
      setViewer(null);
      setSettled(false);
      unsync();
      remove();
    };
  }, [index, onViewer]);

  // The plain street map under the drawn map: its worker and data wait for the first painted tile.
  useEffect(() => {
    const layer =
      viewer && basemap && settled ? new Basemap(viewer, index) : null;
    return () => {
      layer?.destroy();
    };
  }, [viewer, index, basemap, settled]);

  // (MapLibre makes its element position: relative, so it fills one that's placed.)
  return (
    <div className="bg-map absolute inset-0">
      <div
        ref={ref}
        className="size-full"
        role="application"
        aria-label="Map of Toronto"
      />
    </div>
  );
};
