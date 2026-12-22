import type { ReactNode } from "react";

import {
  GlassLayer,
  type GlassOptics,
} from "@/components/liquid-glass/glass-layer";

// The search field's material (GlassInput's OPTICS) without its shadow, as the filter button beside
// it has: on the sidebar, its dark edge line is what shows the button.
const FLUSH: GlassOptics = {
  inner: 0.25,
  reflection: 0.25,
  caustic: 0.25,
  rim: 0.75,
  mirror: 0.25,
  saturation: 2,
  outlineColor: "#000000",
  outlineAlpha: 0.13,
  outlineWidth: 0.85,
  shadow: 0,
};
// Over the page: a shadow, and a rim that bends what passes under it as the menus' does.
const FLOATING: GlassOptics = {
  ...FLUSH,
  bendMode: "bezel",
  bendDepth: 0.6,
  refraction: 2.6,
  dispersion: 0.5,
  rimShine: 0.6,
  saturation: 1.5,
  outlineAlpha: 0.1,
  shadow: 1,
};

/** A round glass button with an icon: over the page with a shadow, or `flush` on a panel, in
 * the material of the fields there. */
export function RoundButton({
  label,
  expanded,
  flush = false,
  onClick,
  className,
  children,
}: {
  label: string;
  expanded?: boolean;
  flush?: boolean;
  onClick: () => void;
  className: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      data-glass-host=""
      onClick={onClick}
      aria-label={label}
      aria-expanded={expanded}
      className={`absolute size-10 cursor-pointer place-items-center rounded-full border border-black/10 bg-white/70 text-neutral-600 outline-none select-none focus-visible:ring-2 focus-visible:ring-blue-500 ${className}`}
    >
      {/* The glass layer must be the host's first child. The drawer grows out of the button over
          the page and lies over it: left out, or it stays in the glass once shut. */}
      <GlassLayer
        tint={flush ? 0.74 : 0.5}
        blur={flush ? 3.5 : 2}
        optics={flush ? FLUSH : FLOATING}
        except={flush ? undefined : "[data-drawer]"}
      />
      <span className="relative [&_svg]:size-5">{children}</span>
    </button>
  );
}
