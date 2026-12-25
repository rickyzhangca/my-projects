import type { Box } from "./worker-tiles";

type Anchor = [x: number, y: number, halfWidth: number, halfHeight: number];

export interface BoundaryData {
  world: number;
  q: number;
  upper: number[][];
  lower: number[][];
  labels: { name: string; upper: boolean; anchors: Anchor[] }[];
}

interface Label {
  anchors: Anchor[];
  font: string;
  lineHeight: number;
  layouts: { rows: string[]; halfWidth: number; halfHeight: number }[];
}

const FONT = { upper: "750 16px system-ui", lower: "600 12px system-ui" };

export const intersects = (a: Box, b: Box) =>
  a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

export const measure = (
  ctx: CanvasRenderingContext2D,
  { name, upper, anchors }: BoundaryData["labels"][number]
): Label => {
  const font = upper ? FONT.upper : FONT.lower;
  const lineHeight = upper ? 18 : 15;
  ctx.font = font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const layout = (rows: string[]) => {
    const metrics = rows.map((row) => ctx.measureText(row));
    const halfWidth =
      Math.max(
        ...metrics.map((m) =>
          Math.max(m.actualBoundingBoxLeft, m.actualBoundingBoxRight)
        )
      ) + 3;
    const halfHeight =
      Math.max(
        ...metrics.map((m) =>
          Math.max(m.actualBoundingBoxAscent, m.actualBoundingBoxDescent)
        )
      ) +
      ((rows.length - 1) * lineHeight) / 2 +
      3;
    return { rows, halfWidth, halfHeight };
  };
  const layouts = [layout([name])];
  const wraps = [...name.matchAll(/[ -]/gu)].map(({ index }) => {
    const split = index + 1;
    return layout([name.slice(0, split).trimEnd(), name.slice(split)]);
  });
  const best = wraps.toSorted((a, b) => a.halfWidth - b.halfWidth).at(0);
  if (best && best.halfWidth < layouts[0].halfWidth) {
    layouts.push(best);
  }
  return { anchors, font, lineHeight, layouts };
};

export const labelPosition = (
  label: Label,
  x0: number,
  y0: number,
  k: number,
  w: number,
  h: number,
  occupied: Box[]
) => {
  for (const [ax, ay, halfWidth, halfHeight] of label.anchors) {
    const x = (ax - x0) * k;
    const y = (ay - y0) * k;
    for (const layout of label.layouts) {
      const { halfWidth: dx, halfHeight: dy } = layout;
      if (dx > halfWidth * k || dy > halfHeight * k) {
        continue;
      }
      const box: Box = [x - dx, y - dy, x + dx, y + dy];
      if (box[0] < 4 || box[1] < 4 || box[2] > w - 4 || box[3] > h - 36) {
        continue;
      }
      if (!occupied.some((b) => intersects(b, box))) {
        return { layout, box, x, y };
      }
    }
  }
  return null;
};
