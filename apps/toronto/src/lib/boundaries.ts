import { labelPosition, measure, intersects } from "./boundary-labels";
import type { BoundaryData } from "./boundary-labels";
import { addCanvasLayer } from "./canvas-layer";
import type { ScreenView, Viewer } from "./map-coords";
import type { TileIndex } from "./tile-index";
import { load } from "./worker-tiles";
import type { Box } from "./worker-tiles";

const INK = "#423047";
const HALO = "#fffaec";

const unpack = (encoded: number[], q: number) => {
  const path = new Path2D();
  let x = encoded[0] * q;
  let y = encoded[1] * q;
  const box: Box = [x, y, x, y];
  path.moveTo(x, y);
  for (let i = 2; i < encoded.length; i += 2) {
    x += encoded[i] * q;
    y += encoded[i + 1] * q;
    path.lineTo(x, y);
    box[0] = Math.min(box[0], x);
    box[1] = Math.min(box[1], y);
    box[2] = Math.max(box[2], x);
    box[3] = Math.max(box[3], y);
  }
  return { path, box };
};

interface Tier {
  width: number;
  lines: ReturnType<typeof unpack>[];
}

const drawer =
  (tiers: Tier[], labels: ReturnType<typeof measure>[]) =>
  (ctx: CanvasRenderingContext2D, { x0, y0, k, w, h, dpr }: ScreenView) => {
    const pad = 2 / k;
    const view: Box = [x0 - pad, y0 - pad, x0 + w / k + pad, y0 + h / k + pad];
    ctx.setTransform(k * dpr, 0, 0, k * dpr, -x0 * k * dpr, -y0 * k * dpr);
    ctx.strokeStyle = INK;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    for (const { width, lines } of tiers) {
      ctx.lineWidth = width / k;
      for (const { path, box } of lines) {
        if (intersects(box, view)) {
          ctx.stroke(path);
        }
      }
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.strokeStyle = HALO;
    ctx.fillStyle = INK;
    ctx.lineWidth = 3;
    const occupied: Box[] = [];
    for (const label of labels) {
      const place = labelPosition(label, x0, y0, k, w, h, occupied);
      if (!place) {
        continue;
      }
      occupied.push(place.box);
      ctx.font = label.font;
      const { rows } = place.layout;
      for (const [i, row] of rows.entries()) {
        const y = place.y + (i - (rows.length - 1) / 2) * label.lineHeight;
        ctx.strokeText(row, place.x, y);
        ctx.fillText(row, place.x, y);
      }
    }
  };

/** Mounts the transparent, noninteractive layer; returns its teardown once the data has arrived. */
export const addBoundaries = async (
  viewer: Viewer,
  index: TileIndex,
  signal: AbortSignal
) => {
  const root = new URL("boundaries/", new URL(index.base, location.href));
  const entryResponse = await load(new URL("index.json", root).href, {
    cache: "no-cache",
    signal,
  });
  // oxlint-disable-next-line typescript/no-unsafe-assignment -- parsed JSON of a file the map's scripts write (its name is checked below)
  const entry: { data: string } = await entryResponse.json();
  if (!/^[a-f0-9]{12}$/u.test(entry.data)) {
    throw new Error("Invalid boundary index");
  }
  const response = await load(new URL(`${entry.data}.json`, root).href, {
    signal,
  });
  // oxlint-disable-next-line typescript/no-unsafe-assignment -- parsed JSON of a file the map's scripts write
  const data: BoundaryData = await response.json();
  signal.throwIfAborted();
  const { world } = index.meta;
  if (data.world !== world) {
    throw new Error("Boundary data does not match the map frame");
  }

  // (Text is measured once, on a canvas of its own; the layer's is made by addCanvasLayer.)
  const measuring = document.createElement("canvas").getContext("2d");
  if (!measuring) {
    throw new Error("No 2D context for municipal boundaries");
  }
  const tiers = [
    { width: 1.15, lines: data.lower.map((line) => unpack(line, data.q)) },
    { width: 2.8, lines: data.upper.map((line) => unpack(line, data.q)) },
  ];
  // Upper tier first; keep the same priority and anchor order during a pan.
  const labels = data.labels
    .toSorted((a, b) => Number(b.upper) - Number(a.upper))
    .map((label) => measure(measuring, label));

  return addCanvasLayer(viewer, world, "boundaries", drawer(tiers, labels));
};
