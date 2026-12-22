// Pictures for the glass to lie over, drawn here: colourful, with hard edges and fine detail, and
// the same in every run (an SVG's edges are not: browsers rasterise it anew as they see fit).
const HUES = [8, 32, 48, 96, 152, 190, 214, 236, 268, 292, 322, 344];
const SIZE = 192;

type Draw = (
  ctx: CanvasRenderingContext2D,
  light: string,
  deep: string
) => void;

const SHAPES: Draw[] = [
  (ctx, light, deep) => {
    for (const [radius, color] of [
      [52, light],
      [24, deep],
    ] as const) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(96, 96, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  },
  (ctx, light) => {
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.moveTo(40, 140);
    ctx.lineTo(96, 44);
    ctx.lineTo(152, 140);
    ctx.fill();
  },
  (ctx, light) => {
    ctx.fillStyle = light;
    for (const [y, width] of [
      [60, 110],
      [89, 110],
      [118, 74],
    ] as const) {
      ctx.fillRect(41, y, width, 14);
    }
  },
  (ctx, light, deep) => {
    ctx.fillStyle = deep;
    ctx.fillRect(52, 52, 40, 88);
    ctx.fillStyle = light;
    ctx.fillRect(100, 52, 40, 88);
  },
];

const PICTURES = HUES.map((hue, place) => {
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return "";
  }
  const fill = ctx.createLinearGradient(0, 0, 0, SIZE);
  fill.addColorStop(0, `hsl(${hue} 92% 62%)`);
  fill.addColorStop(1, `hsl(${hue + 24} 88% 44%)`);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(0, 0, SIZE, SIZE, 44);
  ctx.fill();
  SHAPES[place % SHAPES.length]?.(
    ctx,
    `hsl(${hue} 90% 93%)`,
    `hsl(${hue} 80% 29%)`
  );
  return canvas.toDataURL();
});

export const pictureAt = (place: number) =>
  PICTURES[place % PICTURES.length] ?? "";
