import {
  getEffectiveLampHeight,
  getLampConfig,
  getLampIntensity,
  getLampPointer,
  getNocturneMix,
  getStudioRig,
} from "@/components/lighting/lamp/desk-lamp";
import {
  PLANE_EYE_OFFSET_Y,
  PLANE_PERSPECTIVE,
  PLANE_SHADOW_MARGIN,
} from "@/components/lighting/plane/lit-plane-support";
import type { PaperPlaneSurface } from "@/components/lighting/plane/plane-renderer";
import { projectStudioRigToLocal } from "@/components/lighting/rig/lighting-rig";
import { getRoomGradientTones } from "@/lib/lamp/room-gradient";
import type { PaperPlaneVariant } from "@/lib/origami/origami-plane";
import { buildPlaneMatrix, type ViewportSize } from "@/lib/plane/plane-flight";

import { queryFlightReceiverShadows } from "./plane-flight-overlay-shadows";
import {
  IDENTITY_LINEAR,
  MAX_FLIGHT_DPR,
  REST_COS,
  REST_SIN,
} from "./plane-flight-overlay-support";
import type { FlightStep } from "./plane-flight-overlay-types";

interface GpuFrame {
  /** The desk plane, whose stacking decides which cards shadow it. */
  element: HTMLElement | null;
  flown: FlightStep;
  scale: number;
  /** The sky's texture, while the sky draws the plane. */
  target?: GPUTexture;
  variant: PaperPlaneVariant;
  /** The part of the viewport the canvas covers. */
  view: { height: number; width: number; x: number; y: number };
  viewport: ViewportSize;
}

/** Where Moss World's sun stands on the screen, and its moon (`MOSS_FLOOR`). */
const SKY_LIGHT = { x: -760, y: -620, z: 430 };

/** The light a frame is drawn in: a change of it calls for a new frame. */
export const getLightKey = ({ height, width }: ViewportSize) => {
  const lamp = getLampPointer();
  return [
    getNocturneMix(),
    getLampIntensity(),
    getEffectiveLampHeight(),
    lamp.x,
    lamp.y,
    width,
    height,
    window.devicePixelRatio,
  ].join(",");
};

/** Device px per CSS px of a drawing, which has to fit the sky's texture. */
export const getFlightDensity = (width: number, target?: GPUTexture) =>
  Math.min(
    window.devicePixelRatio || 1,
    MAX_FLIGHT_DPR,
    target ? target.width / width : MAX_FLIGHT_DPR
  );

export const renderGpuFrame = (
  surface: PaperPlaneSurface,
  { element, flown, scale, target, variant, view, viewport }: GpuFrame
) => {
  const { anchor, deskBlend, pose, skyLight } = flown;
  const { height: vh, width: vw } = viewport;
  const dpr = getFlightDensity(view.width, target);
  const lamp = getLampPointer();
  const lampZ = getEffectiveLampHeight();
  const nocturne = getNocturneMix();
  const config = getLampConfig();
  const smoothNocturne = nocturne * nocturne * (3 - 2 * nocturne);
  const screenRig = getStudioRig();
  const litX = lamp.x + (screenRig.horizon.cx - lamp.x) * smoothNocturne;
  const litY = lamp.y + (screenRig.horizon.cy - lamp.y) * smoothNocturne;
  const localRig = projectStudioRigToLocal({
    height: vh,
    linear: IDENTITY_LINEAR,
    rectCenterX: vw * 0.5,
    rectCenterY: vh * 0.5,
    rig: screenRig,
    width: vw,
  });

  // Blend perspective eye seamlessly between the desk card's exact local
  // camera (`anchor + R(-14deg) * (0, EYE_OFFSET_Y) * scale`) and the
  // viewport center in the sky so raised-wing parallax matches 0.00px at
  // both takeoff (t = 0) and landing touchdown/settle (t >= 0.80).
  const deskEyeX = anchor.x - REST_SIN * PLANE_EYE_OFFSET_Y * scale;
  const deskEyeY = anchor.y + REST_COS * PLANE_EYE_OFFSET_Y * scale;
  const deskEyeZ = PLANE_PERSPECTIVE * scale;
  const eyeX = vw * 0.5 + (deskEyeX - vw * 0.5) * deskBlend;
  const eyeY = vh * 0.5 + (deskEyeY - vh * 0.5) * deskBlend;
  const eyeZ = PLANE_PERSPECTIVE + (deskEyeZ - PLANE_PERSPECTIVE) * deskBlend;
  const deskShadowMargin = (PLANE_SHADOW_MARGIN - 52) * scale + 52;

  surface.render({
    bodyOpacity: pose.opacity,
    camera: { x: eyeX, y: eyeY, z: eyeZ },
    fadeShadowBorder: false,
    foldProgress: 1,
    intensity: getLampIntensity(),
    // In the sky the light keeps its place over the plane, as a sun does.
    light: {
      x: litX + (pose.x + SKY_LIGHT.x - litX) * skyLight,
      y: litY + (pose.y + SKY_LIGHT.y - litY) * skyLight,
      z: lampZ + (SKY_LIGHT.z - lampZ) * skyLight,
    },
    pixelHeight: Math.round(view.height * dpr),
    pixelWidth: Math.round(view.width * dpr),
    planePos: { x: pose.x, y: pose.y, z: pose.z },
    rig: localRig,
    // The overlay lies above the room layer, so it lays the room over itself
    // as the plane comes down among the cards, or the desk plane taking over
    // under the room layer would darken it all at once.
    room: {
      center: { x: litX, y: litY },
      radius: config.poolRadiusPx,
      strength: deskBlend * Math.max(0, 1 - nocturne),
      tones: getRoomGradientTones(config),
    },
    rotation: buildPlaneMatrix(pose.yaw, pose.pitch, pose.roll),
    scale: scale * (pose.size ?? 1),
    shadowMargin: deskShadowMargin,
    shadowOpacity: pose.shadowOpacity,
    shadows: queryFlightReceiverShadows({
      deskWeight: deskBlend,
      element,
      lamp: { x: litX, y: litY },
      lampZ,
      nocturne,
      planeZ: pose.z,
      scale,
    }),
    skyLight,
    target,
    variant,
    viewport: view,
  });
};
