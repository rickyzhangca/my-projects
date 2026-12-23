import floor from "@/assets/moss-world/floor.json";

import type { MossFloor } from "./moss-floor-types";

const pair = ([x, y]: readonly number[]): readonly [number, number] => [x, y];

/** The baked geometry (`tools/blender/moss-floor-bake.py`), as it is used. */
export const MOSS_FLOOR: MossFloor = {
  ipad: {
    ...floor.ipad,
    bodyHalf: pair(floor.ipad.bodyHalf),
    glassHalf: pair(floor.ipad.glassHalf),
    screenHalf: pair(floor.ipad.screenHalf),
  },
  sun: { screenDir: pair(floor.sun.screenDir) },
  world: floor.world,
};
