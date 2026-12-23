import { type Arc, fillAura } from "./charge-arcs";
import { createBodyMapRenderer } from "./charge-body-maps";
import {
  AURA_BODY,
  AURA_RGB,
  BODY_LIGHT,
  ORB_Y,
  SLICE_LIGHT,
} from "./charge-config";
import type { getRift } from "./charge-rift";

interface BodyLightFrame {
  arcs: Arc[];
  lightMaps: HTMLCanvasElement[] | undefined;
  now: number;
  offset: number;
  photo: HTMLImageElement | undefined;
  pixelRatio: number;
  returning: boolean;
  rift: ReturnType<typeof getRift>;
}

export const createBodyLightRenderer = (
  context: CanvasRenderingContext2D,
  lightCanvas: HTMLCanvasElement,
  lightContext: CanvasRenderingContext2D | null,
  width: number,
  height: number
) => {
  const { drawRiftLight, drawRimLight } = createBodyMapRenderer(
    lightContext,
    width,
    height
  );
  return ({
    arcs,
    lightMaps,
    now,
    offset,
    photo,
    pixelRatio,
    returning,
    rift,
  }: BodyLightFrame) => {
    const riftLight = Math.max(rift.open, rift.heat, rift.orb * 0.85);
    if (!(photo && lightContext && (arcs.length > 0 || riftLight > 0))) {
      return;
    }
    const scale = pixelRatio * 1.5;
    lightContext.setTransform(scale, 0, 0, scale, 0, 0);
    lightContext.globalCompositeOperation = "source-over";
    lightContext.clearRect(0, 0, width, height);
    if (riftLight > 0 && lightMaps) {
      drawRiftLight(lightMaps, rift, offset, returning);
    } else if (riftLight > 0) {
      const x = rift.x - offset;
      const y = height * ORB_Y;
      const reach = SLICE_LIGHT.radius;
      const gradient = lightContext.createRadialGradient(x, y, 0, x, y, reach);
      const strength = SLICE_LIGHT.opacity * riftLight;
      gradient.addColorStop(0, `rgba(235, 250, 255, ${strength})`);
      gradient.addColorStop(0.4, `rgba(120, 215, 255, ${strength * 0.55})`);
      gradient.addColorStop(1, "rgba(120, 215, 255, 0)");
      lightContext.fillStyle = gradient;
      lightContext.fillRect(x - reach, y - reach, reach * 2, reach * 2);
    }
    for (const arc of arcs) {
      if (arc.dark || arc.path.length === 0) {
        continue;
      }
      const fade = Math.sqrt(1 - (now - arc.born) / arc.life);
      const x = (arc.from.x + arc.to.x) / 2;
      const y = (arc.from.y + arc.to.y) / 2;
      const radius =
        BODY_LIGHT.radius +
        Math.hypot(arc.to.x - arc.from.x, arc.to.y - arc.from.y) / 3;
      const gradient = lightContext.createRadialGradient(x, y, 0, x, y, radius);
      const rgb = arc.violet ? "190, 175, 255" : "170, 225, 255";
      gradient.addColorStop(0, `rgba(${rgb}, ${BODY_LIGHT.opacity * fade})`);
      gradient.addColorStop(1, `rgba(${rgb}, 0)`);
      lightContext.fillStyle = gradient;
      lightContext.fillRect(x - radius, y - radius, radius * 2, radius * 2);
      fillAura(
        lightContext,
        AURA_BODY,
        arc.path,
        fade,
        arc.violet ? AURA_RGB.violet : AURA_RGB.blue
      );
      if (arc.forkPath) {
        fillAura(
          lightContext,
          AURA_BODY,
          arc.forkPath,
          fade * 0.8,
          arc.violet ? AURA_RGB.violet : AURA_RGB.blue
        );
      }
    }
    if (lightMaps) {
      drawRimLight(lightMaps, arcs, now);
    }
    lightContext.globalCompositeOperation = "destination-in";
    lightContext.drawImage(photo, 0, 0, width, height);
    context.drawImage(lightCanvas, 0, 0, width, height);
  };
};
