import type { RoomGradientTone } from "@/lib/lamp/room-gradient";
import type { PaperPlaneVariant } from "@/lib/origami/origami-plane";
import type { Mat3 } from "@/lib/plane/plane-flight";

import type { LocalShadowProxy } from "../desk/desk-proxies";
import type { LocalStudioRig } from "../rig/lighting-rig";

/**
 * The room's dimming laid over the plane, for a canvas above the room layer
 * (the flight overlay): stops around `center` in viewport px, `strength` 0..1.
 */
export interface PlaneRoomTint {
  center: { x: number; y: number };
  radius: number;
  strength: number;
  tones: readonly RoomGradientTone[];
}

/** A canvas and the part of the world it shows. */
export interface PlaneView {
  pixelHeight: number;
  pixelWidth: number;
  viewport: { height: number; width: number; x: number; y: number };
}

/** The view is the shadow's, and the paper's unless it has a `body` of its own. */
export interface PlaneRenderFrame extends PlaneView {
  body?: PlaneView;
  bodyOpacity: number;
  camera: { x: number; y: number; z: number };
  fadeShadowBorder: boolean;
  foldProgress: number;
  intensity: number;
  light: { x: number; y: number; z: number };
  planePos: { x: number; y: number; z: number };
  rig: LocalStudioRig;
  /** Absent on the desk, which the room layer already dims. */
  room?: PlaneRoomTint;
  rotation: Mat3;
  scale: number;
  shadowMargin: number;
  shadowOpacity: number;
  shadows: readonly LocalShadowProxy[];
  /** 1 where the sun lights the paper in an open sky; 0 on the desk. */
  skyLight?: number;
  /** Drawn to instead of the canvas, from its top left corner. */
  target?: GPUTexture;
  variant: PaperPlaneVariant;
}

export interface PaperPlaneSurface {
  destroy: () => void;
  prepareVariant: (variant: PaperPlaneVariant) => Promise<void>;
  render: (frame: PlaneRenderFrame) => void;
}
