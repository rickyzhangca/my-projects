/**
 * What the desk shows of the toy car, kept as one picture for its 3D self to
 * wear (the time machine's journey). The desk stays the only one that paints
 * the car: its photo in the lamp's light, the charge running over it, the ice
 * it comes home in. Each painter hands its canvas over as soon as it has
 * drawn, since a WebGPU canvas can be read only then.
 */
export const PICTURE = {
  height: 117,
  /** Room round the car's box, CSS px: its edges need a little. */
  margin: 8,
  width: 248,
};
/** Bottom to top, as the card stacks them. */
const LAYERS = ["body", "effects", "glow", "charge"] as const;
type LayerName = (typeof LAYERS)[number];
type Source = HTMLCanvasElement | HTMLImageElement;

/** Where a painter's canvas lies, CSS px from the corner of the car's box. */
interface Placement {
  height: number;
  left: number;
  top: number;
  width: number;
}

export interface TimecarPicture {
  canvas: OffscreenCanvas;
  /** Goes up whenever the picture changes. */
  version: number;
}

interface Recording {
  context: OffscreenCanvasRenderingContext2D;
  isHeld: boolean;
  isStale: boolean;
  layers: Map<LayerName, OffscreenCanvasRenderingContext2D>;
  picture: TimecarPicture;
  scale: number;
}

let recording: Recording | null = null;
/** Told that a picture is wanted: whoever paints only on change paints now. */
const painters = new Set<() => void>();

const createContext = (scale: number) =>
  new OffscreenCanvas(
    Math.round((PICTURE.width + PICTURE.margin * 2) * scale),
    Math.round((PICTURE.height + PICTURE.margin * 2) * scale)
  ).getContext("2d");

export const onTimecarPictureWanted = (paint: () => void) => {
  painters.add(paint);
  return () => {
    painters.delete(paint);
  };
};

/** As sharp as the screen has the card, `width` client px wide, and a bit. */
export const getPictureScale = (width: number) =>
  Math.min(
    4,
    Math.max(2, (width / PICTURE.width) * (window.devicePixelRatio || 1) * 1.25)
  );

/** Starts keeping the picture, at `scale` px of it per CSS px of the card. */
export const recordTimecar = (scale: number) => {
  const context = createContext(scale);
  recording = context
    ? {
        context,
        isHeld: false,
        isStale: false,
        layers: new Map(),
        picture: { canvas: context.canvas, version: 0 },
        scale,
      }
    : null;
  for (const paint of painters) {
    paint();
  }
};

export const stopRecordingTimecar = () => {
  recording = null;
};

/** From here on it stays as it is: the desk goes on without the car. */
export const holdTimecarPicture = () => {
  if (recording) {
    recording.isHeld = true;
  }
};

export const isTimecarRecorded = () => recording !== null && !recording.isHeld;

/** A painter has just drawn `source`, or, with none, has nothing to show. */
export const putTimecarLayer = (
  name: LayerName,
  source: Source | null,
  placement: Placement
) => {
  if (!recording || recording.isHeld) {
    return;
  }
  const { layers, scale } = recording;
  const layer = layers.get(name) ?? createContext(scale);
  if (!layer) {
    return;
  }
  layers.set(name, layer);
  layer.clearRect(0, 0, layer.canvas.width, layer.canvas.height);
  if (source && source.width > 0 && source.height > 0) {
    const { margin } = PICTURE;
    layer.imageSmoothingQuality = "high";
    layer.drawImage(
      source,
      (placement.left + margin) * scale,
      (placement.top + margin) * scale,
      placement.width * scale,
      placement.height * scale
    );
  }
  recording.isStale = true;
};

/** The car as the desk last painted it, once its body has been. */
export const getTimecarPicture = (): TimecarPicture | null => {
  if (!recording?.layers.has("body")) {
    return null;
  }
  const { context, layers, picture } = recording;
  if (recording.isStale) {
    recording.isStale = false;
    picture.version += 1;
    context.clearRect(0, 0, context.canvas.width, context.canvas.height);
    for (const name of LAYERS) {
      const layer = layers.get(name);
      if (layer) {
        context.drawImage(layer.canvas, 0, 0);
      }
    }
  }
  return picture;
};
