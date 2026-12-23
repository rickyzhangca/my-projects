import type { DeskProxy } from "./desk-proxies-types";

export const MAX_CASTERS = 64;

export const HEADER_FLOATS = 28;

export const CASTER_FLOATS = 16;

export const TOTAL_FLOATS = HEADER_FLOATS + MAX_CASTERS * CASTER_FLOATS;

/** 0.5 backing px per CSS px: soft shadows need no full-Retina resolution. */
export const PLANE_SCALE = 0.5;

export const MAX_PLANE_DIM = 2048;

export const FADE_IN_MS = 700;

/** These match `canvas-item-land` and `canvas-item-fade` in the styles. */
export const ENTRANCE_RISE_MS = 820;

export const ENTRANCE_RISE_OFFSET_PX = 30;

/** Held over the desk, a card is nearer the eye. */
export const ENTRANCE_RISE_SCALE_DELTA = 0.06;

/** How high it starts, in desk px: its shadow lies off to the side, and soft. */
export const ENTRANCE_LIFT_PX = 90;

/**
 * The plane fills the whole footprint behind each card, so the shadow follows
 * the card's own 150ms fade a little late, or it shows through the card.
 */
export const ENTRANCE_SHADOW_DELAY_MS = 50;

export const ENTRANCE_SHADOW_FADE_MS = 200;

export const ENTRANCE_REDUCED_DELAY_MS = 140;

export const ENTRANCE_REDUCED_FADE_MS = 260;

export const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;

export const smoothstep = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

/** Exact solver for CSS `cubic-bezier(0.2, 0.7, 0.2, 1)` used by `canvas-item-land`. */
export const easeOutRise = (t: number) => {
  if (t <= 0) {
    return 0;
  }
  if (t >= 1) {
    return 1;
  }
  let u = t ** 0.4;
  for (let i = 0; i < 4; i += 1) {
    const inv = 1 - u;
    const x = 3 * inv * inv * u * 0.2 + 3 * inv * u * u * 0.2 + u * u * u;
    const dx = 3 * inv * inv * 0.2 + 3 * u * u * 0.8;
    u = Math.min(1, Math.max(0, u - (x - t) / dx));
  }
  const inv = 1 - u;
  return 3 * inv * inv * u * 0.7 + 3 * inv * u * u + u * u * u;
};

export interface EntranceMeta {
  delayMs: number;
  hasOrigin: boolean;
  originX: number;
  originY: number;
  tiltRad: number;
}

export const WHITESPACE_RE = /\s+/u;

export const DEFAULT_ENTRANCE_META: EntranceMeta = {
  delayMs: 0,
  hasOrigin: false,
  originX: 0,
  originY: 0,
  tiltRad: 0,
};

export const readEntranceMeta = (
  itemRoot: Element | null,
  cache: WeakMap<Element, EntranceMeta>
): EntranceMeta => {
  if (!itemRoot) {
    return DEFAULT_ENTRANCE_META;
  }
  const cached = cache.get(itemRoot);
  if (cached !== undefined) {
    return cached;
  }
  let meta = DEFAULT_ENTRANCE_META;
  if (itemRoot instanceof HTMLElement) {
    const delayMs =
      Number.parseFloat(itemRoot.style.getPropertyValue("--entrance-delay")) ||
      0;
    const tiltDeg =
      Number.parseFloat(itemRoot.style.getPropertyValue("--entrance-tilt")) ||
      0;
    const parts = itemRoot.style.transformOrigin.trim().split(WHITESPACE_RE);
    const ox = Number.parseFloat(parts[0] ?? "");
    const oy = Number.parseFloat(parts[1] ?? "");
    const hasOrigin = Number.isFinite(ox) && Number.isFinite(oy);
    meta = {
      delayMs,
      hasOrigin,
      originX: hasOrigin ? ox : 0,
      originY: hasOrigin ? oy : 0,
      tiltRad: (tiltDeg * Math.PI) / 180,
    };
  }
  cache.set(itemRoot, meta);
  return meta;
};

export const readEntranceState = ({
  cameraScale,
  entranceStartedAt,
  held,
  metaCache,
  now,
  proxy,
  reducedMotion,
}: {
  cameraScale: number;
  entranceStartedAt: number | null;
  held: boolean;
  metaCache: WeakMap<Element, EntranceMeta>;
  now: number;
  proxy: DeskProxy;
  reducedMotion: boolean;
}) => {
  let active = false;
  let fadeAlpha = 1;
  let riseLift = 0;
  let riseRemaining = 0;
  let meta = DEFAULT_ENTRANCE_META;
  if (entranceStartedAt !== null) {
    meta = readEntranceMeta(proxy.itemRoot, metaCache);
    const delay = reducedMotion ? 0 : meta.delayMs;
    const age = Math.max(0, now - entranceStartedAt - delay);
    const shadowDelay = reducedMotion
      ? ENTRANCE_REDUCED_DELAY_MS
      : ENTRANCE_SHADOW_DELAY_MS;
    const shadowFade = reducedMotion
      ? ENTRANCE_REDUCED_FADE_MS
      : ENTRANCE_SHADOW_FADE_MS;
    fadeAlpha = smoothstep((age - shadowDelay) / shadowFade);
    if (!reducedMotion && held && age < ENTRANCE_RISE_MS) {
      riseRemaining = 1 - easeOutRise(age / ENTRANCE_RISE_MS);
      riseLift = riseRemaining * ENTRANCE_LIFT_PX * cameraScale;
    }
    if (fadeAlpha < 1 || riseRemaining > 1e-4) {
      active = true;
    }
  }

  return { active, fadeAlpha, meta, riseLift, riseRemaining };
};
