import { card } from "@/scenes/card";
import { corners } from "@/scenes/corners";
import { input } from "@/scenes/input";
import { layer } from "@/scenes/layer";
import { menu } from "@/scenes/menu";
import { popup } from "@/scenes/popup";
import { tabs } from "@/scenes/tabs";
import type { Scene } from "@/scenes/types";

/** Every part of the package, one scene each. A new part needs a scene here: the tests go through all. */
export const SCENES: readonly Scene[] = [
  layer,
  card,
  tabs,
  popup,
  menu,
  input,
  corners,
];

export const sceneOf = (id: string | null): Scene =>
  SCENES.find((scene) => scene.id === id) ?? layer;
