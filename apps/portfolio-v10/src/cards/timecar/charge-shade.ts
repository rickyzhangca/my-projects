import type { RefObject } from "react";

import { offerDeskStage } from "@/lib/desk-stage";

import { getCarPlace } from "./car-place";
import { type ChargeScreen, createChargeScreen } from "./charge-screen";
import shadeSource from "./charge-shade.glsl?raw";
import roomDark from "./room-dark.glsl?raw";

/** Past the viewport's edges, as a share of it: the camera leans in. */
const ROOM = 0.12;
/** Its grain may be coarser than the screen's, but never blurred away. */
const MAX_PIXELS = 4_000_000;

export interface ShadeFrame {
  /** How dark it is far from the car, 0 to 1. */
  dark: number;
  /** The charge's light on the desk, and where, from the car's middle, px. */
  light: number;
  lightAt: { x: number; y: number };
  /** How much of the dark the pool round the car is spared, 0 to 1. */
  pool: number;
  poolAt: number;
}

/** The desk's own dimming (charge-shade.glsl), under the car alone. */
export const createShade = (
  bodyRef: RefObject<HTMLDivElement | null>,
  width: number,
  isReady: () => boolean
) => {
  let canvas: HTMLCanvasElement | undefined;
  let screen: ChargeScreen | undefined;
  let isBuilding = false;
  let isDisposed = false;
  /** The journey has it now, and lets it go in its own time. */
  let isHeld = false;
  let placedFor = "";
  let written = "";
  /** The canvas's box, from the car's middle, in the desk's px. */
  let box = { height: 0, left: 0, top: 0, width: 0 };

  const build = async () => {
    if (isBuilding) {
      return;
    }
    isBuilding = true;
    const next = document.createElement("canvas");
    next.setAttribute("aria-hidden", "true");
    next.dataset.chargeShade = "";
    next.style.cssText =
      "position:absolute;pointer-events:none;max-width:none;image-rendering:pixelated;z-index:99998";
    const built = await createChargeScreen(
      next,
      "Charge shade",
      roomDark + shadeSource,
      "corner * uFrame.zw + uFrame.xy"
    );
    if (isDisposed) {
      built.destroy();
      return;
    }
    canvas = next;
    screen = built;
  };

  /** Over all of the desk in view, wherever that has been panned to. */
  const place = (next: HTMLCanvasElement) => {
    const button = bodyRef.current?.parentElement;
    const host = button?.closest<HTMLElement>(
      ".canvas-entrance-item"
    )?.parentElement;
    if (!(button && host)) {
      return false;
    }
    const view = `${host.closest<HTMLElement>(".react-transform-component")?.style.transform} ${window.innerWidth} ${window.innerHeight} ${getCarPlace(button)}`;
    if (next.isConnected && view === placedFor) {
      return true;
    }
    const rect = button.getBoundingClientRect();
    const hostRect = host.getBoundingClientRect();
    const zoom = rect.width / width;
    if (!(zoom > 0)) {
      return false;
    }
    placedFor = view;
    const across = (window.innerWidth * (1 + ROOM * 2)) / zoom;
    const down = (window.innerHeight * (1 + ROOM * 2)) / zoom;
    const left = (-ROOM * window.innerWidth - hostRect.left) / zoom;
    const top = (-ROOM * window.innerHeight - hostRect.top) / zoom;
    box = {
      height: down,
      left: left - (rect.left + rect.width / 2 - hostRect.left) / zoom,
      top: top - (rect.top + rect.height / 2 - hostRect.top) / zoom,
      width: across,
    };
    Object.assign(next.style, {
      height: `${down}px`,
      left: `${left}px`,
      top: `${top}px`,
      width: `${across}px`,
    });
    const full = Math.min(window.devicePixelRatio || 1, 2) * zoom;
    const density = Math.min(full, Math.sqrt(MAX_PIXELS / (across * down)));
    const [wide, high] = [across, down].map((px) => Math.round(px * density));
    // Setting its size, even to the same one, makes the GPU start over.
    if (next.width !== wide || next.height !== high) {
      next.width = wide;
      next.height = high;
    }
    written = "";
    if (next.parentElement !== host) {
      host.append(next);
    }
    return true;
  };

  const remove = () => {
    if (!isHeld) {
      placedFor = "";
      canvas?.remove();
    }
  };

  const write = (frame: ShadeFrame) => {
    if (isHeld) {
      return;
    }
    if (frame.dark <= 0 && frame.light < 0.01) {
      remove();
      return;
    }
    if (!(canvas && screen && place(canvas))) {
      return;
    }
    const { dark, light, lightAt, pool, poolAt } = frame;
    const next = [dark, pool, poolAt, light, lightAt.x, lightAt.y]
      .map((value) => value.toFixed(3))
      .join(" ");
    if (next === written) {
      return;
    }
    written = next;
    const { draw, gl } = screen;
    draw((at) => {
      gl.uniform4f(at("uFrame"), box.left, box.top, box.width, box.height);
      gl.uniform4f(at("uPool"), dark, pool, poolAt, 0);
      gl.uniform4f(at("uGlow"), lightAt.x, lightAt.y, light, 0);
    });
  };

  const release = offerDeskStage({
    fade: (share) => {
      isHeld = share > 0;
      if (canvas) {
        // Given back, it is whole again for the next charge.
        canvas.style.opacity = isHeld && share < 1 ? String(share) : "";
      }
      if (!isHeld) {
        remove();
      }
    },
    hold: () => {
      isHeld = true;
    },
    isReady,
  });

  return {
    destroy: () => {
      isDisposed = true;
      isHeld = false;
      release();
      remove();
      screen?.destroy();
    },
    remove,
    /** Builds it ahead of the first charge. */
    warm: () => {
      build().catch(() => {
        // Without WebGL2 the desk stays as bright as it was.
      });
    },
    write,
  };
};
