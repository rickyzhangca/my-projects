export const MAX_CASTERS = 64;

export const HEADER_FLOATS = 28;

export const CASTER_FLOATS = 16;

export const TOTAL_FLOATS = HEADER_FLOATS + MAX_CASTERS * CASTER_FLOATS;

/** 0.5 backing px per CSS px: soft shadows need no full-Retina resolution. */
export const PLANE_SCALE = 0.5;

export const MAX_PLANE_DIM = 2048;

export const FADE_IN_MS = 700;

/** As in `src/lib/canvas-entrance.ts`, which the shader check cannot import. */
export const ENTRANCE_FALL_MS = 1150;

/** How high the scene starts, in desk px: its shadows lie wide and soft. */
export const ENTRANCE_LIFT_PX = 120;

/**
 * The plane fills the whole footprint behind each card, so the shadow follows
 * the card's own fade a little late, or it shows through the card.
 */
export const ENTRANCE_SHADOW_DELAY_MS = 90;

export const ENTRANCE_SHADOW_FADE_MS = 320;

export const ENTRANCE_REDUCED_DELAY_MS = 140;

export const ENTRANCE_REDUCED_FADE_MS = 260;

export const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;

export const smoothstep = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

/** Solves `cubic-bezier(0.22, 0.5, 0.2, 1)`, the curve of `canvas-item-fall`. */
export const easeFall = (t: number) => {
  if (t <= 0) {
    return 0;
  }
  if (t >= 1) {
    return 1;
  }
  let u = t ** 0.4;
  for (let i = 0; i < 4; i += 1) {
    const inv = 1 - u;
    const x = 3 * inv * inv * u * 0.22 + 3 * inv * u * u * 0.2 + u * u * u;
    const dx =
      3 * inv * inv * 0.22 + 6 * inv * u * (0.2 - 0.22) + 3 * u * u * 0.8;
    u = Math.min(1, Math.max(0, u - (x - t) / dx));
  }
  const inv = 1 - u;
  return 3 * inv * inv * u * 0.5 + 3 * inv * u * u + u * u * u;
};

/**
 * A shadow stays where its item will lie and closes in under it: only its
 * height changes. The item's own larger, further out look is perspective.
 */
export const readEntranceState = ({
  cameraScale,
  entranceStartedAt,
  held,
  now,
  reducedMotion,
}: {
  cameraScale: number;
  entranceStartedAt: number | null;
  held: boolean;
  now: number;
  reducedMotion: boolean;
}) => {
  if (entranceStartedAt === null) {
    return { active: false, fadeAlpha: 1, riseLift: 0 };
  }
  const age = Math.max(0, now - entranceStartedAt);
  const fadeAlpha = reducedMotion
    ? smoothstep((age - ENTRANCE_REDUCED_DELAY_MS) / ENTRANCE_REDUCED_FADE_MS)
    : smoothstep((age - ENTRANCE_SHADOW_DELAY_MS) / ENTRANCE_SHADOW_FADE_MS);
  const isFalling = !reducedMotion && held && age < ENTRANCE_FALL_MS;
  const riseLift = isFalling
    ? (1 - easeFall(age / ENTRANCE_FALL_MS)) * ENTRANCE_LIFT_PX * cameraScale
    : 0;
  return { active: fadeAlpha < 1 || isFalling, fadeAlpha, riseLift };
};
