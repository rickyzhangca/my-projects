import type { App, Icon } from "../../lib/catalog.ts";
import { imageFor, styleOf } from "../../lib/catalog.ts";

/** The plate behind a popover's icon or icons; it fades with the card, the icon on it does not. */
export const PLATE =
  "relative isolate rounded-smooth-16 before:absolute before:inset-0 before:-z-10 before:rounded-smooth-inherit before:opacity-(--glass-out) before:transition-colors";

/**
 * An icon in a style, large. The `hero` is the one the popover grows out of: the grid's own icon,
 * so it stays while the rest of the card fades.
 */
export function IconFigure({
  app,
  icon,
  shown = "light",
  hero = false,
}: {
  app: App;
  icon: Icon;
  shown?: string;
  hero?: boolean;
}) {
  const { thumb } = imageFor(icon, shown);
  return (
    <img
      data-glass-hero={hero ? "" : undefined}
      key={thumb}
      src={`${import.meta.env.BASE_URL}${thumb}`}
      alt={`${app.name}, ${styleOf(shown).label}`}
      className="aspect-square w-full object-contain"
      style={icon.px <= 48 ? { imageRendering: "pixelated" } : undefined}
    />
  );
}
