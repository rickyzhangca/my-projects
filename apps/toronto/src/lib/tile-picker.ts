import type { MapMouseEvent } from "maplibre-gl";

import { formatCreated } from "./dev-registry";
import type { ParsedRegistry } from "./dev-registry";
import { lngLat, mapPx } from "./map-coords";
import type { Viewer } from "./map-coords";
import { tileId } from "./tile-id";
import type { TileIndex } from "./tile-index";

// Dev only, on the true-north map: hovering outlines the painted tile under the pointer (the 992 px cell of
// pilot.py's grid it owns; neighbours overlap it by 256 px), shows its id, batch and creation time from
// data/next-registry.json, and a click copies its id (g+12_-3, as sunzone.tile_id names it).

const STEP = 992;

const copy = (text: string) => {
  // navigator.clipboard needs a secure context; a LAN address over http isn't one.
  if (window.isSecureContext && Boolean(navigator.clipboard)) {
    void navigator.clipboard.writeText(text);
    return;
  }
  const area = Object.assign(document.createElement("textarea"), {
    value: text,
  });
  area.style.cssText = "position:fixed;opacity:0";
  document.body.append(area);
  area.select();
  // oxlint-disable-next-line typescript/no-deprecated -- the only way to copy without a secure context
  document.execCommand("copy");
  area.remove();
};

export const addTilePicker = (
  viewer: Viewer,
  index: TileIndex,
  registry: ParsedRegistry | null = null
): (() => void) => {
  const half = index.meta.world / 2;
  const box = document.createElement("div");
  box.style.cssText =
    "position:absolute;pointer-events:none;border:2px solid #ff2d55;background:rgba(255,45,85,.12);" +
    "box-sizing:border-box;display:none;z-index:5";
  const label = document.createElement("div");
  label.style.cssText =
    "position:absolute;left:-2px;bottom:100%;margin-bottom:3px;padding:2px 6px;border-radius:4px;background:rgba(190,18,60,.92);color:#fff;" +
    "font:600 11px/16px ui-monospace,monospace;white-space:nowrap;backdrop-filter:blur(6px)";
  box.append(label);
  viewer.getContainer().append(box);

  let cell: [number, number] | null = null;
  let mouse: { x: number; y: number } | null = null;

  const describe = (id: string) => {
    const info = registry?.grid.get(id);
    if (!info) {
      return id;
    }
    const parts = [id, info.tile.batch, formatCreated(info.tile.created)];
    if (info.seams > 0) {
      parts.push(`+${info.seams} seam${info.seams > 1 ? "s" : ""}`);
    }
    return parts.join(" · ");
  };

  const place = () => {
    if (!mouse) {
      return;
    }
    const w = index.meta.world;
    const [px, py] = mapPx(w, viewer.unproject([mouse.x, mouse.y]));
    const c = Math.floor((px - half) / STEP);
    const r = Math.floor((py - half) / STEP);
    cell = [c, r];
    const a = viewer.project(lngLat(w, c * STEP + half, r * STEP + half));
    const b = viewer.project(
      lngLat(w, (c + 1) * STEP + half, (r + 1) * STEP + half)
    );
    Object.assign(box.style, {
      display: "block",
      left: `${a.x}px`,
      top: `${a.y}px`,
      width: `${b.x - a.x}px`,
      height: `${b.y - a.y}px`,
    });
    if ((label.dataset.copied ?? "") === "") {
      label.textContent = describe(tileId(c, r));
    }
  };

  const onMove = (e: MapMouseEvent) => {
    mouse = e.point;
    place();
  };
  const onLeave = () => {
    mouse = null;
    box.style.display = "none";
  };
  let timer = 0;
  const onClick = (e: MapMouseEvent) => {
    mouse = e.point;
    place();
    if (!cell) {
      return;
    }
    const id = tileId(...cell);
    copy(id);
    label.dataset.copied = "1";
    label.textContent = `${id} copied`;
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      delete label.dataset.copied;
      place();
    }, 1200);
  };
  viewer.on("mousemove", onMove);
  viewer.on("mouseout", onLeave);
  viewer.on("click", onClick);
  viewer.on("move", place);

  return () => {
    clearTimeout(timer);
    viewer.off("mousemove", onMove);
    viewer.off("mouseout", onLeave);
    viewer.off("click", onClick);
    viewer.off("move", place);
    box.remove();
  };
};
