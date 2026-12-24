import burstSheetUrl from "@/assets/timecar/burst.webp";
import flameSheetUrl from "@/assets/timecar/flames.webp";
import { getTimelineGeometry } from "@/lib/time-machine/time-machine";

import { FLOOR, loadBakedSheet, WHEEL } from "../baked-sheet";
import { loadPageImage } from "../page-image";
import { readColor } from "../read-color";
import { createPages } from "../room/room-space-pages";
import { takeTurn } from "../take-turn";
import { TIMELINE, WINDOW_COUNT } from "../time-machine-constants";
import { getScreenshotNow } from "../version-screenshot";
import { loadCarAtlas } from "./car/car-atlas";
import { loadCarMesh } from "./car/car-mesh";
import { createLayerDraw } from "./layer-draw";
import type { LayerFrame } from "./layer-uniforms";
import { createPasses } from "./passes";
import { UNITS } from "./units";

/** The slice shows the row's pages sharply for a moment before they are it. */
const PAGE = { height: 640, width: 1024 };

interface JourneyLayer {
  canvas: HTMLCanvasElement;
  clear: () => void;
  draw: (frame: LayerFrame) => void;
  /** See CarMesh. */
  middle: number;
  setDeskColor: (color: string) => void;
  /** What the present's window shows (desk-picture.ts). */
  setDeskPicture: (picture: HTMLCanvasElement) => void;
}

const loadSheet = async (url: string) => {
  const response = await fetch(url);
  return await createImageBitmap(await response.blob());
};

const buildLayer = async (): Promise<JourneyLayer> => {
  const canvas = document.createElement("canvas");
  canvas.style.cssText =
    "position:fixed;inset:0;width:100%;height:100%;z-index:4;pointer-events:none";
  canvas.setAttribute("aria-hidden", "true");
  canvas.dataset.timeMachineJourney = "";
  // The toolbar's glass comes back as the car does, and takes a picture of what
  // is around it: this canvas in it held the page up for 60ms at 5K.
  canvas.dataset.glassSkip = "";
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: true,
    depth: true,
    premultipliedAlpha: true,
  });
  if (!gl) {
    throw new Error("No WebGL2");
  }
  const [mesh, , passes, burst, fire] = await Promise.all([
    loadCarMesh(),
    loadCarAtlas(gl),
    createPasses(gl),
    loadSheet(burstSheetUrl),
    loadSheet(flameSheetUrl),
  ]);
  const pages = createPages(gl, WINDOW_COUNT, PAGE);
  const drawing = createLayerDraw({
    canvas,
    gl,
    mesh,
    passes,
    sheets: { burst, fire },
  });
  const { window: size } = getTimelineGeometry(
    { height: window.innerHeight, width: window.innerWidth },
    WINDOW_COUNT
  );
  await Promise.all([
    (async () => {
      await drawing.warm();
      burst.close();
      fire.close();
    })(),
    // Without them the floor and the wheels are plain.
    loadBakedSheet(gl, UNITS.floor, FLOOR).catch(() => null),
    loadBakedSheet(gl, UNITS.wheel, WHEEL).catch(() => null),
    ...TIMELINE.map(async (version, position) => {
      try {
        const url = getScreenshotNow(version);
        const image = await loadPageImage(url, size, PAGE);
        await takeTurn(() => pages.setImage(position + 1, image));
      } catch {
        // Its window is dark in the slice.
      }
    }),
  ]);
  return {
    canvas,
    clear: drawing.clear,
    draw: drawing.draw,
    middle: mesh.middle,
    setDeskColor: (color) => {
      pages.setColor(0, color);
      drawing.setDeskColor(readColor(color));
    },
    setDeskPicture: (picture) => pages.setPicture(0, picture),
  };
};

let current: JourneyLayer | null = null;
let building: Promise<void> | undefined;

/** The car and its road, once built; kept for every later journey. */
export const getJourneyLayer = () => current;

/**
 * Builds the layer ahead of a journey. Without it (no WebGL2, or not in time)
 * the car leaves by the desk's own effect and the room opens after it.
 */
export const loadJourneyLayer = async () => {
  building ??= (async () => {
    try {
      const layer = await buildLayer();
      layer.canvas.addEventListener("webglcontextlost", () => {
        // The rest of the way goes without it, and so do later ones.
        current = null;
        layer.canvas.remove();
      });
      current = layer;
    } catch (error) {
      current = null;
      if (import.meta.env.DEV) {
        console.warn("The time machine has no car to drive:", error);
      }
    }
  })();
  await building;
  return current;
};
