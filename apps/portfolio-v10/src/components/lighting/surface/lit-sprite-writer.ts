import { type LampShadow, lampShadowOpacity } from "@/lib/lamp/lamp-shadow";

import { type Drawn, OPACITY_STEP, SHADOW_STEP } from "./lit-sprite-draw";

/**
 * Writes a sprite canvas's offset and opacity, skipping changes too small to
 * see so the compositor is not handed a new frame for nothing.
 */
export const createSpriteWriter = (canvas: HTMLCanvasElement) => {
  let written = "";

  const hide = () => {
    if (written !== "hidden") {
      written = "hidden";
      canvas.style.opacity = "0";
    }
  };

  const place = (
    drawn: Drawn | null,
    shadow: LampShadow,
    screenScale: number
  ) => {
    if (!drawn) {
      return;
    }
    const x = Math.round((drawn.left + shadow.x) * screenScale * 4) / 4;
    const y = Math.round((drawn.top + shadow.y) * screenScale * 4) / 4;
    const opacity = lampShadowOpacity(shadow.opacity, shadow.nocturne ?? 0);
    const key = `${x} ${y} ${opacity}`;
    if (key === written) {
      return;
    }
    const [lastX, lastY, lastOpacity] = written.split(" ").map(Number);
    if (
      lastX !== undefined &&
      lastY !== undefined &&
      lastOpacity !== undefined &&
      Math.max(Math.abs(x - lastX), Math.abs(y - lastY)) < SHADOW_STEP &&
      Math.abs(opacity - lastOpacity) < OPACITY_STEP
    ) {
      return;
    }
    written = key;
    canvas.style.transform = `translate(${x / screenScale}px, ${y / screenScale}px)`;
    canvas.style.opacity = opacity.toFixed(3);
  };

  /** Forgets what was written, after a new bitmap is drawn. */
  const invalidate = () => {
    written = "";
  };

  return { hide, invalidate, place };
};
