import {
  ARRIVAL,
  getOrb,
  type getSliceTimes,
} from "@/lib/time-machine/flux-charge";

import type { Trip } from "../trip";
import { SLICE_OPEN_MS, SNAP_FLASH_MS } from "./charge-config";

interface RiftState {
  departedAt: number;
  emergedMs: number;
  rear: number;
  returnedAt: number;
  slice: ReturnType<typeof getSliceTimes>;
  trip: Trip;
  width: number;
}

export const getRift = (state: RiftState, now: number) => {
  const { departedAt, emergedMs, rear, returnedAt, slice, trip, width } = state;
  if (trip === "departing") {
    const elapsed = now - departedAt;
    const open =
      elapsed >= slice.opensAt && elapsed < slice.goneAt
        ? Math.min(1, (elapsed - slice.opensAt) / SLICE_OPEN_MS)
        : 0;
    const since = elapsed - slice.goneAt;
    const orb = getOrb(elapsed, width, rear);
    return {
      heat: elapsed >= slice.noseAt && elapsed < slice.goneAt ? 1 : 0,
      open,
      orb: elapsed < slice.goneAt ? orb.size : 0,
      since: since >= 0 && since < SNAP_FLASH_MS ? since : -1,
      x: orb.x,
    };
  }
  if (trip === "returning") {
    const since = now - returnedAt;
    const [, , lastFlash = 0] = ARRIVAL.flashesMs;
    const open =
      since >= lastFlash
        ? Math.min(1, (since - lastFlash) / SLICE_OPEN_MS) *
          (1 - Math.min(1, Math.max(0, (since - emergedMs) / 90)))
        : 0;
    return {
      heat:
        since >= ARRIVAL.appearMs && since < emergedMs
          ? 1
          : Math.max(0, 1 - (since - emergedMs) / 90),
      open,
      orb: 0,
      since: -1,
      x: ARRIVAL.slidePx,
    };
  }
  return { heat: 0, open: 0, orb: 0, since: -1, x: 0 };
};
