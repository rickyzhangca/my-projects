import { describe, expect, it } from "vite-plus/test";

import {
  REST_WOBBLE,
  sampleBadgeWobble,
  WOBBLE_DURATION_S,
  WOBBLE_INITIAL_TILT,
  WOBBLE_MIN_TILT,
  WOBBLE_OMEGA_END,
  WOBBLE_OMEGA_START,
} from "./badge-wobble";

describe(sampleBadgeWobble, () => {
  it("decays tilt smoothly from initial impact and clamps cleanly to rest", () => {
    const radius = 50;
    const start = sampleBadgeWobble(0, radius, 0.5);

    expect(start.active).toBe(true);
    expect(start.theta).toBeCloseTo(WOBBLE_INITIAL_TILT, 8);
    expect(start.extraLift).toBeCloseTo(
      radius * Math.sin(WOBBLE_INITIAL_TILT),
      8
    );

    let prevTheta = start.theta;
    for (const t of [0.1, 0.25, 0.45, 0.65, 0.78]) {
      const sample = sampleBadgeWobble(t, radius, 0.5);

      expect(sample.active).toBe(true);
      expect(sample.theta).toBeGreaterThanOrEqual(WOBBLE_MIN_TILT);
      expect(sample.theta).toBeLessThan(prevTheta);
      expect(sample.extraLift).toBeCloseTo(radius * Math.sin(sample.theta), 8);

      prevTheta = sample.theta;
    }

    expect(sampleBadgeWobble(WOBBLE_DURATION_S, radius, 0.5)).toEqual(
      REST_WOBBLE
    );
    expect(sampleBadgeWobble(WOBBLE_DURATION_S + 0.5, radius, 0.5)).toEqual(
      REST_WOBBLE
    );
    expect(sampleBadgeWobble(-0.1, radius, 0.5)).toEqual(REST_WOBBLE);
    expect(sampleBadgeWobble(Number.NaN, radius, 0.5)).toEqual(REST_WOBBLE);
  });

  it("accelerates precession rate as the rim flattens and completes ~2.5-3 cycles", () => {
    const phi0 = 0.7;
    const t0 = sampleBadgeWobble(0, 50, phi0);
    const tMid = sampleBadgeWobble(0.4, 50, phi0);
    const tLate = sampleBadgeWobble(0.75, 50, phi0);
    const tNearEnd = sampleBadgeWobble(0.82, 50, phi0);

    expect(t0.omega).toBeCloseTo(WOBBLE_OMEGA_START, 6);
    expect(tMid.omega).toBeGreaterThan(t0.omega);
    expect(tLate.omega).toBeGreaterThan(tMid.omega);
    expect(tNearEnd.omega).toBeGreaterThan(tLate.omega);
    expect(tNearEnd.omega).toBeLessThanOrEqual(WOBBLE_OMEGA_END);

    // Finite-difference derivative of phi(t) matches instantaneous omega(t).
    const dt = 1e-4;
    const before = sampleBadgeWobble(0.5 - dt, 50, phi0);
    const after = sampleBadgeWobble(0.5 + dt, 50, phi0);
    const mid = sampleBadgeWobble(0.5, 50, phi0);

    expect((after.phi - before.phi) / (2 * dt)).toBeCloseTo(mid.omega, 4);

    // Completes between 2.5 and 3.1 rim-roll cycles before resting flat.
    const cycles = (tNearEnd.phi - phi0) / (Math.PI * 2);

    expect(cycles).toBeGreaterThanOrEqual(2.5);
    expect(cycles).toBeLessThanOrEqual(3.1);
  });
});
