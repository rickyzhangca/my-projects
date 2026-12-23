import type { Size } from "@/lib/time-machine/time-machine";

import { getLayerQuality } from "./layer-quality";

/** As sharp as the desk, whose picture the car starts out wearing. */
const MAX_DENSITY = 2;
/** On the largest screens it is drawn a little coarser to keep its pace. */
const MAX_PIXELS = 9e6;

/** The layer's own px to one of the page. */
export const getDensity = ({ height, width }: Size) =>
  getLayerQuality() *
  Math.min(
    MAX_DENSITY,
    window.devicePixelRatio || 1,
    Math.sqrt(MAX_PIXELS / (width * height))
  );
