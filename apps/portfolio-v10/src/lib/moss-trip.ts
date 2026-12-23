/**
 * What the flight to and from Moss World shares with the paper plane that
 * flies it. The two draw in loops of their own and load apart, so each writes
 * its half here every frame and reads the other's.
 */
export type MossTripPhase =
  /** Not in Moss World, or it is still loading. */
  | "idle"
  | "ascent"
  | "open"
  | "descent"
  /** Moss World opened without WebGPU: no flight, and no sky to fly in. */
  | "grounded";

export interface ScreenBox {
  bottom: number;
  left: number;
  right: number;
  top: number;
}

export interface MossTrip {
  /** The camera's depth in the cloud: 0 below its base, 1 at rest above it. */
  cloud: number;
  /** What the iPad covers this frame, in flight too; null while it is away. */
  cover: (ScreenBox & { radius: number }) | null;
  /** The iPad's edges on the screen once it is at rest there, in CSS px. */
  ipad: ScreenBox | null;
  phase: MossTripPhase;
  /** Time left of the camera's flight, or null while it has not set off. */
  remainingMs: number | null;
  /**
   * How much of the plane the sky sets in its own ASCII: 0 all paper, 1 all
   * type. The print comes up as it leaves the cloud.
   */
  type: number;
}

/** Where on the screen the plane's drawing in the sky's texture lies. */
export interface PlaneImage {
  /** Texture px per CSS px. */
  density: number;
  /** Its sides, in CSS px. */
  size: number;
  x: number;
  y: number;
}

export interface SkyPlane {
  /** Nose direction on the screen, in radians. */
  heading: number;
  /** Set while the sky draws the plane, from its `target`. */
  image: PlaneImage | null;
  /** Nose to tail on the screen, in CSS px; 0 while there is no plane. */
  length: number;
  /** How strongly it shades the cloud, 0 to 1. */
  shade: number;
  /**
   * Set while the sky draws the plane: Moss World then moves it, once for each
   * frame it draws and before it does, and the plane keeps no loop of its own.
   */
  step: ((now: number) => void) | null;
  /** The sky's square texture for the plane, on the device they share. */
  target: GPUTexture | null;
  x: number;
  y: number;
}

const IDLE: MossTrip = {
  cloud: 0,
  cover: null,
  ipad: null,
  phase: "idle",
  remainingMs: null,
  type: 0,
};

export const mossTrip: MossTrip = { ...IDLE };

export const skyPlane: SkyPlane = {
  heading: 0,
  image: null,
  length: 0,
  shade: 0,
  step: null,
  target: null,
  x: 0,
  y: 0,
};

/** Moves a plane that waits for Moss World's frame; it says where next. */
export const stepSkyPlane = (now: number) => {
  const { step } = skyPlane;
  skyPlane.step = null;
  step?.(now);
};

export const resetMossTrip = () => {
  Object.assign(mossTrip, IDLE);
  // No more frames come from there, so the plane finds its way home alone.
  requestAnimationFrame(stepSkyPlane);
};

export const hideSkyPlane = () => {
  skyPlane.image = null;
  skyPlane.length = 0;
  skyPlane.step = null;
  skyPlane.shade = 0;
};
