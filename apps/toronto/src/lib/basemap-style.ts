import type { Kind } from "./basemap-types";

// Lines drawn bottom to top, water under them. Line widths: metres on the ground, but never thinner than `min` CSS px.
export const STYLE: Record<
  Kind,
  { color: string; metres?: number; min?: number }
> = {
  water: { color: "rgb(200 213 224)" },
  river: { color: "rgb(200 213 224)", metres: 14, min: 1.2 },
  secondary: { color: "rgb(255 255 255 / 0.75)", metres: 10, min: 0.8 },
  primary: { color: "rgb(255 255 255 / 0.9)", metres: 16, min: 1.4 },
  motorway: { color: "rgb(255 255 255)", metres: 28, min: 2.4 },
};
export const ORDER: Kind[] = [
  "water",
  "river",
  "secondary",
  "primary",
  "motorway",
];
export const LINES = ORDER.filter((k) => k !== "water");
