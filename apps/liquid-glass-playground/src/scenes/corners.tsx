import { GlassLayer } from "@my-projects/liquid-glass/glass-layer";
import type { GlassOptics } from "@my-projects/liquid-glass/glass-layer";

import { group, pick } from "@/lab/controls";
import type { Values } from "@/lab/controls";
import { cornerGroup, cornerStyle } from "@/scenes/corner";
import type { Corner } from "@/scenes/corner";
import type { Scene } from "@/scenes/types";

interface Check {
  size: number;
  edge: boolean;
}

// The shape alone: solid glass with no light and no shadow, its canvas's alpha is its outline.
const PLAIN: GlassOptics = {
  tintColor: "#1d4ed8",
  light: 0,
  shadow: 0,
  mirror: 0,
  refraction: 0,
  cursorLight: false,
};

const CornersScene = ({ values }: { values: Values }) => {
  const { size, edge } = {
    size: 160,
    edge: true,
    ...pick<Check>(values, "check"),
  };
  const { radius, curve } = {
    radius: 40,
    curve: 1.72,
    ...pick<Corner>(values, "corner"),
  };
  return (
    <div className="flex flex-wrap justify-center gap-8">
      {[1, curve, 2.5].map((k, i) => (
        // (As wide as the box, whatever its caption: on part of a pixel, browsers snap the CSS box
        // and not the canvas.)
        <figure
          key={i}
          style={{ width: size }}
          className="flex flex-col items-center text-[13px]"
        >
          <div className="relative" style={{ width: size, height: size }}>
            {edge && (
              <div
                data-css-box=""
                className="rounded-lab absolute inset-0 bg-red-500"
                style={cornerStyle({ radius, curve: k })}
              />
            )}
            <div
              data-corner={k}
              data-glass-host=""
              className="rounded-lab absolute inset-0"
              style={cornerStyle({ radius, curve: k })}
            >
              <GlassLayer tint={1} swell={false} optics={PLAIN} />
            </div>
          </div>
          <figcaption className="mt-3 h-5 leading-5 whitespace-nowrap tabular-nums">
            curve {k}
          </figcaption>
        </figure>
      ))}
    </div>
  );
};

export const corners: Scene = {
  id: "corners",
  title: "Corners",
  about:
    "Blue glass over a red box of the same CSS. Red at an edge is where the glass and the CSS differ; a hair of it is the two edges' antialiasing.",
  backdrop: "blank",
  groups: [
    cornerGroup(40, 1.72),
    group<Check>("Check", "check", {
      size: { kind: "number", min: 24, max: 300, step: 1, usual: 160 },
      edge: { kind: "switch", usual: true },
    }),
  ],
  presets: [
    { name: "Tight box", values: { "check.size": 60, "corner.radius": 28 } },
    { name: "Large", values: { "check.size": 280, "corner.radius": 110 } },
  ],
  Component: CornersScene,
};
