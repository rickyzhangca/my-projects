import { drawPaperFibres } from "@/lib/paper-fibres";

const GRID_STEP_PX = 8.5;

export interface GraphPaper {
  fill: string;
  height: number;
  /** How strongly the grid is printed, 0..1. */
  print: number;
  /** Canvas px per px of the sheet. */
  scale: number;
  width: number;
}

/** Draws a sheet of graph paper, unfolded and without ink. */
export const drawGraphPaper = (
  ctx: OffscreenCanvasRenderingContext2D,
  { fill, height, print, scale, width }: GraphPaper
) => {
  ctx.scale(scale, scale);

  // Crisp bright natural white bond/graph paper (zero yellow cast!).
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, width, height);

  // Clean engineering graph grid in flat unfolded sheet space.
  ctx.strokeStyle = `rgba(92, 148, 212, ${0.25 * print})`;
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  for (let x = GRID_STEP_PX * 0.5; x < width; x += GRID_STEP_PX) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let y = GRID_STEP_PX * 0.5; y < height; y += GRID_STEP_PX) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  // Subtle coral-red notebook margin rule running down the sheet.
  ctx.strokeStyle = `rgba(218, 112, 112, ${0.24 * print})`;
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.moveTo(34, 0);
  ctx.lineTo(34, height);
  ctx.stroke();

  drawPaperFibres(ctx, {
    height,
    // A little more than a card: the grid's lines hide some of it.
    strength: 1.2,
    width,
  });

  // The cut edge, half of it on the sheet: what shows of the paper's thickness.
  ctx.strokeStyle = "rgba(74, 80, 94, 0.2)";
  ctx.lineWidth = 1;
  ctx.strokeRect(0, 0, width, height);
};
