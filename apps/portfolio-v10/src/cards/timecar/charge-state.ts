import type { Arc } from "./charge-arcs";
import type { Mote } from "./charge-motes";
import type { SliceBolt } from "./charge-slice-bolts";
import type { Trail } from "./charge-trip-frame";
import type { Trip } from "./flux-charge";
import type { TripTrails } from "./trip-renderer";

export interface ChargeState {
  arcs: Arc[];
  departedAt: number;
  departedCalled: boolean;
  impactSurge: number;
  lastBurning: TripTrails[];
  level: number;
  motes: Mote[];
  pixelRatio: number;
  plasmaFlicker: number;
  plasmaFlickerNext: number;
  plasmaFlickerTarget: number;
  plasmaLight: number;
  plasmaShift: number;
  plasmaX: number;
  returnedAt: number;
  returnedCalled: boolean;
  sliceBolts: SliceBolt[];
  steamTimer: number | undefined;
  trails: Trail[];
  trip: Trip;
}

export const createChargeState = (trip: Trip): ChargeState => ({
  arcs: [],
  departedAt: Number.NEGATIVE_INFINITY,
  departedCalled: false,
  impactSurge: 0,
  lastBurning: [],
  level: 0,
  motes: [],
  pixelRatio: 1,
  plasmaFlicker: 1,
  plasmaFlickerNext: 0,
  plasmaFlickerTarget: 1,
  plasmaLight: 0,
  plasmaShift: 0,
  plasmaX: 0,
  returnedAt: Number.NEGATIVE_INFINITY,
  returnedCalled: false,
  sliceBolts: [],
  steamTimer: undefined,
  trails: [],
  trip,
});
