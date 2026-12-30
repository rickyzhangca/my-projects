import { getLeanLens } from "@/lib/desk/desk-lean";
import { getTimelineGeometry } from "@/lib/time-machine/time-machine";
import { getLens } from "@/lib/time-machine/time-machine-projection";

import { getPose } from "../time-machine-helpers";
import type { Script } from "./script";
import { getClosingScript } from "./script-closing";
import { getOpeningScript } from "./script-opening";
import { getClosingTrack, getOpeningTrack, type Track } from "./track";

const VIEWPORT = { height: 900, width: 1440 };
const SPOT = { height: 117, width: 248, x: 600, y: 390 };
const MIDDLE = -0.2;
const geometry = getTimelineGeometry(VIEWPORT, 6);
export const desk = getLens(VIEWPORT, getPose(geometry, "closing", 0, 0));
const rest = getPose(geometry, "timeline", 0, geometry.step);
export const row = getLens(VIEWPORT, rest);
export const { width } = VIEWPORT;
const car = { x: SPOT.x + SPOT.width / 2, y: SPOT.y + SPOT.height / 2 };
export const lean = getLeanLens(VIEWPORT, car, 1);

export const opening = getOpeningTrack(SPOT, MIDDLE, geometry, rest);
export const closing = getClosingTrack(SPOT, MIDDLE, geometry, rest);
export const journeys: [string, Track, Script][] = [
  [
    "opening",
    opening,
    getOpeningScript({
      charge: 1,
      desk: lean,
      getRest: () => row,
      track: opening,
      width,
    }),
  ],
  [
    "closing",
    closing,
    getClosingScript({ desk, from: row, track: closing, width }),
  ],
];
