import { mossTrip } from "@/lib/moss/moss-trip";
import { PLANE_WIDTH } from "@/lib/origami/origami-plane";
import type { FlightFramePose, ViewportSize } from "@/lib/plane/plane-flight";
import { toScreen } from "@/lib/plane/plane-flight-path";

/** The paper's reach from its centre, however it turns, over its length. */
const REACH = 0.68;

/** Where the plane is seen on the screen, and how far it reaches from there. */
export const getSeenPlane = (
  pose: FlightFramePose,
  scale: number,
  viewport: ViewportSize
) => {
  const { mag, x, y } = toScreen(pose, viewport);
  return { reach: PLANE_WIDTH * scale * (pose.size ?? 1) * mag * REACH, x, y };
};

/**
 * The iPad floats higher than the plane, whose canvas lies over it: how much
 * of the plane it hides, and the outline to cut out of the flight.
 */
export const getPlaneCover = (
  { reach, x, y }: ReturnType<typeof getSeenPlane>,
  viewport: ViewportSize
): { clip: string; isCovered: boolean } => {
  const { cover } = mossTrip;
  if (
    !cover ||
    x + reach < cover.left ||
    x - reach > cover.right ||
    y + reach < cover.top ||
    y - reach > cover.bottom
  ) {
    return { clip: "", isCovered: false };
  }
  const { bottom, left, radius, right, top } = cover;
  const isCovered =
    x - reach > left &&
    x + reach < right &&
    y - reach > top &&
    y + reach < bottom;
  const at = (...values: number[]) =>
    values.map((value) => value.toFixed(1)).join(" ");
  const arc = (toX: number, toY: number) =>
    `A${at(radius, radius)} 0 0 1 ${at(toX, toY)}`;
  const outline = [
    `M${at(left + radius, top)}H${at(right - radius)}`,
    `${arc(right, top + radius)}V${at(bottom - radius)}`,
    `${arc(right - radius, bottom)}H${at(left + radius)}`,
    `${arc(left, bottom - radius)}V${at(top + radius)}`,
    `${arc(left + radius, top)}Z`,
  ].join("");
  const screen = `M0 0H${viewport.width}V${viewport.height}H0Z`;
  return { clip: `path(evenodd, "${screen}${outline}")`, isCovered };
};
