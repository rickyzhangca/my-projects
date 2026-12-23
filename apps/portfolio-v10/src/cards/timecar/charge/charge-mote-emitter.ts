import { MOTES, type Point } from "@/lib/time-machine/flux-charge";

import type { Trip } from "../trip";
import { between } from "./charge-arcs";
import { MOTE_LOOK } from "./charge-config";
import type { Mote } from "./charge-motes";

interface MoteEmission {
  coils: Point[];
  departedAt: number;
  dt: number;
  motes: Mote[];
  noseAt: number;
  now: number;
  trip: Trip;
}

export const createMoteEmitter = (width: number, height: number) => {
  let moteBudget = 0;
  return ({
    coils,
    departedAt,
    dt,
    motes,
    noseAt,
    now,
    trip,
  }: MoteEmission) => {
    const elapsed = now - departedAt;
    if (trip !== "departing" || elapsed > noseAt || coils.length === 0) {
      moteBudget = 0;
      return;
    }
    moteBudget += MOTES.drive * dt;
    while (moteBudget >= 1) {
      moteBudget -= 1;
      let from: Point | undefined;
      for (let pick = 0; pick < 3; pick += 1) {
        const coil = coils[Math.floor(Math.random() * coils.length)];
        if (
          coil &&
          coil.x >= width * 0.12 &&
          (!from ||
            Math.abs(coil.y - height / 2) > Math.abs(from.y - height / 2))
        ) {
          from = coil;
        }
      }
      if (!from) {
        continue;
      }
      const side = from.y < height * 0.5 ? -1 : 1;
      motes.push({
        born: now,
        bow: side * between(MOTES.bow),
        from,
        life: between(MOTES.life),
        phase: Math.random() * Math.PI * 2,
        scale: 0.85 + Math.random() * 0.35,
        toOffset: {
          x: (Math.random() - 0.5) * 9,
          y: side * (1.5 + Math.random() * 6) + (Math.random() - 0.5) * 5,
        },
        violet: Math.random() < MOTE_LOOK.violetShare,
      });
    }
  };
};
