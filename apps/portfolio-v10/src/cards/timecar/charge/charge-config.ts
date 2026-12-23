/** Local and device-pixel bounds for the car, trails and shader. */
export const MARGIN = 130;
export const ORB_Y = 0.52;
export const OFFSCREEN_PX = 40;
export const TRAIL_MARGIN = { above: 170, behind: 60, below: 40 } as const;
export const MAX_FIRE_PX = 4000;
export const MAX_SHADER_PX = 4096;
export const ARC_LIFE_MS = { max: 220, min: 90 } as const;
export const SLICE_BOLTS = [0.2, 0.5, 0.8] as const;
export const SLICE_JAG_MS = { max: 55, min: 26 } as const;
export const CUT_FEATHER_PX = { inside: 4, outside: 22 } as const;
export const SLICE_OPEN_MS = 220;
export const SNAP_FLASH_MS = 400;
export const FLASH_FORKS = [
  { count: 5, reach: 50 },
  { count: 7, reach: 95 },
  { count: 9, reach: 165 },
] as const;
export const ROOM_DIM = {
  carPool: 0.4,
  inSeconds: 0.22,
  lastPerSecond: 0.3,
  liftSeconds: 0.3,
  outer: 0.9,
  /** Under this much charge the car goes back under what is left of it. */
  lowerLevel: 0.2,
  outSeconds: 0.55,
  parkedOutSeconds: 0.1,
  parked: 0.72,
  poolMax: 0.5,
  poolSeconds: 0.18,
  returnMs: 1000,
} as const;
export const PLASMA_LAMP = { curve: 0.7, weight: 1 } as const;
/** How much of the plasma's light the parked car gives off, and of its shadows. */
export const CHARGE_LIGHT = { light: 0.4, shadow: 0.25 } as const;
export const PLASMA_FLICKER = {
  easeSeconds: 0.04,
  holdMs: { max: 100, min: 30 },
  max: 1.12,
  min: 0.88,
} as const;
export const STEAM_UPLOAD_DELAY_MS = 1500;
/** Gone by the 3D car, that is until the fire it left in the room is out. */
export const RIDE_UPLOAD_DELAY_MS = 9200;
/** How hard the road shakes it, of the engine's own at full charge. */
export const ROAD_SHAKE = 0.6;
export const MOTE_LOOK = {
  layers: [
    { core: false, opacity: 0.24, width: 7.8 },
    { core: false, opacity: 0.44, width: 4.8 },
    { core: true, opacity: 0.72, width: 2.8 },
    { core: true, opacity: 0.98, width: 1.5 },
  ],
  sheath: {
    blue: "85, 200, 255",
    blueCore: "210, 245, 255",
    violet: "225, 125, 255",
    violetCore: "248, 220, 255",
  },
  steps: 8,
  violetShare: 0.42,
} as const;
export const AURA = [
  [5, 0.05],
  [3.3, 0.11],
  [2.1, 0.22],
  [1.35, 0.42],
] as const;
export const AURA_BODY = [
  [13, 0.08],
  [7, 0.14],
] as const;
export const AURA_RGB = {
  blue: "110, 215, 255",
  magenta: "235, 140, 255",
  violet: "195, 165, 255",
} as const;
export const BOLT_WIDTH = { root: 1.25, tip: 0.32 } as const;
export const JAG_MS = { max: 80, min: 45 } as const;
export const STROBE = { chance: 0.3, max: 34, min: 17 } as const;
export const BODY_LIGHT = { opacity: 0.32, radius: 34 } as const;
export const CAR_LIGHT_TINT = {
  cold: [170, 222, 255],
  rim: [95, 190, 255],
} as const;
export const CAR_LIGHT_GAIN = { orb: 0.6, rim: 0.45, slice: 0.65 } as const;
export const RIM_BOLTS = 3;
export const SLICE_LIGHT = { opacity: 0.35, radius: 85 } as const;
export const SHUTTER_MS = 16;
export const MAX_BLUR_PX = 90;
export const BLUR_SHARE_PX = { from: 6, full: 16 } as const;
export const SURGE_SECONDS = 0.2;
export const TRACKS = {
  front: 0.21,
  rear: 0.79,
  rows: [0.2, 0.94],
} as const;
export const GLARE_MS = 120;
export const SKID_FADE_MS = 1600;
export const FLASH_ROOM = { x: 480, y: 210 } as const;
export const LANDING_BOLTS = 4;
export const LANDING_ARC_PX = { max: 45, min: 25 } as const;
export const GLOW = {
  bolts: { color: [0.32, 0.58, 1], max: 1.1, perArc: 0.2, z: 34 },
  fire: { color: [1, 0.52, 0.2], strength: 1.4, z: 20 },
  flash: { color: [0.85, 0.92, 1], strength: 2.4, z: 80 },
  plasma: { color: [0.38, 0.72, 1] },
} as const;
export const MAX_TRAILS = 2;
export const SHADER_DENSITY = 0.75;
