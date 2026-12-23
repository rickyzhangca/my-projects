/** CSS px a side; two device px share one on the screens that show it best. */
const TILE = 256;
const TILE_SCALE = 2;
/** Fibres in each square of 100 px a side. */
const DENSITY = 1100;
/** The property papers read the grain from, unset until it is drawn. */
export const PAPER_GRAIN_PROPERTY = "--paper-grain";

type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

interface FibreOptions {
  height: number;
  /** Scales how far the fibres stand off the sheet. */
  strength?: number;
  /** Repeats fibres that cross an edge on the opposite one. */
  tiles?: boolean;
  width: number;
}

/** The same sheet on every visit, so a picture of the desk can be compared. */
const createRandom = () => {
  let seed = 1_337_421;
  return () => {
    seed = (seed * 1_664_525 + 1_013_904_223) % 4_294_967_296;
    return seed / 4_294_967_296;
  };
};

/**
 * Pressed fibres: short curling threads, each barely off the sheet, so many
 * that they read as its tooth; long or sparse ones read as hairs lying on it.
 * Dark ones are what shows by day, on white; light ones by night, on dark stock.
 */
export const drawPaperFibres = (
  context: Context,
  { height, strength = 1, tiles = false, width }: FibreOptions
) => {
  const random = createRandom();
  const wraps = tiles ? [-1, 0, 1] : [0];
  const count = Math.round((width * height * DENSITY) / 10_000);
  context.save();
  context.lineCap = "round";
  for (let i = 0; i < count; i += 1) {
    const x = random() * width;
    const y = random() * height;
    const length = 1 + random() ** 3 * 7;
    const heading = random() * Math.PI * 2;
    const bend = heading + (random() - 0.5) * 2.4;
    const dark = random() < 0.5;
    const alpha = strength * (0.4 + random() * 0.6);
    context.strokeStyle = dark
      ? `rgb(74 80 94 / ${0.05 * alpha})`
      : `rgb(255 255 255 / ${0.026 * alpha})`;
    context.lineWidth = 0.35 + random() * 0.3;
    context.beginPath();
    for (const across of wraps) {
      for (const down of wraps) {
        const left = x + across * width;
        const top = y + down * height;
        const midX = left + (Math.cos(heading) * length) / 2;
        const midY = top + (Math.sin(heading) * length) / 2;
        context.moveTo(left, top);
        context.quadraticCurveTo(
          midX,
          midY,
          midX + (Math.cos(bend) * length) / 2,
          midY + (Math.sin(bend) * length) / 2
        );
      }
    }
    context.stroke();
  }
  context.restore();
};

let started = false;

/**
 * Draws the grain every sheet on the desk shares, once, and hands it to CSS.
 * It lies under the ink at the screen's own resolution: the lamp's shading is
 * drawn at one pixel per CSS px, where a fibre is too thin to appear.
 */
export const loadPaperGrain = () => {
  if (started) {
    return;
  }
  started = true;
  const canvas = document.createElement("canvas");
  canvas.width = TILE * TILE_SCALE;
  canvas.height = TILE * TILE_SCALE;
  const context = canvas.getContext("2d");
  if (!context) {
    return;
  }
  context.scale(TILE_SCALE, TILE_SCALE);
  drawPaperFibres(context, { height: TILE, tiles: true, width: TILE });
  canvas.toBlob((blob) => {
    if (blob) {
      document.documentElement.style.setProperty(
        PAPER_GRAIN_PROPERTY,
        `url(${URL.createObjectURL(blob)})`
      );
    }
  });
};
