import type { Mode } from "./transit-data";
import type { TransitGL, View } from "./transit-gl";
import type { ModeData } from "./transit-mode";
import {
  BUILDING_STOP,
  CASING,
  INTERCHANGE,
  rgba,
  STYLES,
  WHITE,
} from "./transit-style";
import type { Size } from "./transit-style";

/** Draws one mode's uploaded lines and stops. `mpp`: map metres per map px. */
export const drawMode = (
  gl: TransitGL,
  mode: Mode,
  d: ModeData,
  view: View,
  mpp: number
) => {
  const { lines, links, stops } = d;
  if (!lines || !links || !stops) {
    return;
  }
  const style = STYLES[mode];
  // metres per CSS px
  const mpc = mpp / view.k;
  const size = (s: Size) => Math.min(s.max, Math.max(s.min, s.metres / mpc));
  const width = size(style.line);
  // All casings first, so lines that cross aren't cut by each other's.
  gl.drawLines(lines, view, {
    half: width / 2 + style.casing,
    colour: CASING,
    dash: false,
  });
  gl.drawLines(lines, view, {
    half: width / 2,
    colours: d.colours,
    dashed: d.dashed,
    dash: true,
  });

  const { stopsFrom } = style;
  const opacity =
    stopsFrom === Infinity
      ? 1
      : Math.min(1, Math.max(0, (stopsFrom - mpc) / (stopsFrom * 0.25)));
  if (opacity <= 0) {
    return;
  }
  const r = size(style.stop);
  // An interchange's link: a bar in the markers' outline and fill, under them.
  const ring = r * INTERCHANGE;
  const outline = Math.max(0.9, ring * 0.4);
  const colour = rgba(style.colour, opacity);
  gl.drawLines(links, view, {
    half: (ring * 1.3) / 2,
    colour,
    dash: false,
  });
  gl.drawLines(links, view, {
    half: (ring * 1.3 - 2 * outline) / 2,
    colour: [1, 1, 1, opacity],
    dash: false,
  });
  for (const [i, g] of d.index.stops.entries()) {
    const interchange = g.kind === "interchange";
    const rr = interchange ? ring : r;
    gl.drawStops(stops, i, view, {
      r: rr,
      lw: interchange ? outline : Math.max(0.9, rr * 0.32),
      fill: WHITE,
      stroke: g.state === "building" ? BUILDING_STOP : rgba(style.colour),
      opacity,
    });
  }
};
