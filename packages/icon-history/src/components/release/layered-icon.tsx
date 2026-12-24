import { type ReactNode, useState } from "react";

import type { App, Icon } from "../../lib/catalog.ts";
import { styleOf } from "../../lib/catalog.ts";
import { type Layers, useLayers } from "../../lib/layers.ts";
import { useHover } from "../../lib/use-hover.ts";
import { useParting } from "../../lib/use-parting.ts";
import { useSite } from "../../lib/use-site.ts";
import { IconFigure } from "./icon-figure.tsx";

// The stack seen from its side: turned about its upright, so every layer still reads. Apart, it is
// about as wide as the whole icon was, so the plate keeps its margins.
const TURN = 42; // degrees
const TILT = -14;
const SIZE = 0.58; // of the picture's width: one layer
const REACH = 0.48; // of the picture's width: how far apart the first and last layers stand, seen from here

/**
 * A card's icon, which comes apart into its layers under the mouse (on a touch screen, or from the
 * keyboard, at a press) and closes up again as the mouse leaves.
 *
 * Whole, it is the icon as the system draws it (`hero`, the one the popover grows from). Its layers lie
 * under it, exactly on it, and the picture fades off them as they part. `--part` runs all of it
 * (useParting). A card that closes shows the picture at once, for it to become the grid's icon.
 */
export function LayeredIcon({
  app,
  icon,
  shown,
}: {
  app: App;
  icon: Icon;
  shown: string;
}) {
  const whole = <IconFigure app={app} icon={icon} shown={shown} hero />;
  if (icon.source !== "iconservices" || icon.whole) return whole;
  return (
    <Layered icon={icon} shown={shown}>
      {whole}
    </Layered>
  );
}

function Layered({
  icon,
  shown,
  children,
}: {
  icon: Icon;
  shown: string;
  children: ReactNode;
}) {
  const layers = useLayers(icon, shown);
  const { ref, hovered, handlers } = useHover<HTMLButtonElement>();
  const [pressed, setPressed] = useState(false);
  const apart = Boolean(layers) && (hovered || pressed);
  useParting(ref, apart);
  return (
    <button
      ref={ref}
      type="button"
      aria-pressed={apart}
      aria-label="Show the icon's layers"
      {...handlers}
      onClick={(e) => {
        const { pointerType } = e.nativeEvent as globalThis.PointerEvent;
        if (pointerType !== "mouse") setPressed(!pressed);
      }}
      // (after: the whole plate answers the mouse, not only the icon.)
      className="rounded-smooth-16 relative block w-full cursor-default outline-none after:absolute after:-inset-5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-500"
    >
      {layers && <Stack layers={layers} dark={styleOf(shown).dark} />}
      <span
        className="relative block group-data-closed/glass:!opacity-100"
        style={{ opacity: "clamp(0, 1 - var(--part, 0) * 12, 1)" }}
      >
        {children}
      </span>
    </button>
  );
}

function Stack({
  layers: { src, count },
  dark,
}: {
  layers: Layers;
  dark: boolean;
}) {
  const { edgeToEdge } = useSite();
  const last = count - 1;
  const step =
    (REACH * 100) / SIZE / Math.sin((TURN * Math.PI) / 180) / Math.max(last, 2);
  return (
    <span
      aria-hidden
      className="@container pointer-events-none absolute inset-0 group-data-closed/glass:invisible"
      style={{ opacity: "clamp(0, var(--part, 0) * 1000, 1)" }}
    >
      <span
        className="absolute inset-0 transform-3d"
        style={{
          transform: `scale(calc(1 - var(--part, 0) * ${1 - SIZE})) rotateX(calc(var(--part, 0) * ${TILT}deg)) rotateY(calc(var(--part, 0) * ${TURN}deg))`,
        }}
      >
        {Array.from({ length: count }, (_, i) => (
          <span
            key={i}
            className="absolute inset-0"
            style={{
              transform: `translateZ(calc(var(--part, 0) * ${((i - last / 2) * step).toFixed(1)}cqw))`,
            }}
          >
            {/* The icon's outline, so a small or pale layer still shows where it sits. */}
            {i > 0 && (
              <span
                className={`absolute border ${edgeToEdge ? "rounded-icon inset-0" : "rounded-smooth-44 inset-[9.8%]"} ${dark ? "border-white/20 bg-white/[0.03]" : "border-black/15 bg-black/[0.02]"}`}
                style={{ opacity: "var(--part, 0)" }}
              />
            )}
            <span
              className="absolute inset-0"
              style={{
                backgroundImage: `url(${src})`,
                backgroundSize: `${count * 100}% 100%`,
                backgroundPosition: `${(i / last) * 100}% 0`,
              }}
            />
          </span>
        ))}
      </span>
    </span>
  );
}
