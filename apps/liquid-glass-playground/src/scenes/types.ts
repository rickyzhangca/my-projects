import type { ComponentType } from "react";

import type { Group, Values } from "@/lab/controls";

export const BACKDROPS = [
  "blank",
  "text",
  "pictures",
  "lines",
  "dark",
  "halves",
  "moving",
] as const;
export type Backdrop = (typeof BACKDROPS)[number];

export interface Preset {
  name: string;
  values: Values;
}

export interface Scene {
  id: string;
  title: string;
  about: string;
  /** What it lies over until another is chosen. */
  backdrop: Backdrop;
  groups: Group[];
  presets: Preset[];
  Component: ComponentType<{ values: Values }>;
}
