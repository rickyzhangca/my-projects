import { describe, expect, it } from "vite-plus/test";

import { getTimelineGeometry } from "@/lib/time-machine/time-machine";

import {
  APPROACH_SCALE,
  LANDING_SCALE,
  WINDOW_COUNT,
} from "./time-machine-constants";
import { getPose } from "./time-machine-helpers";
import { CLOSING_SHOT, getShotPose, OPENING_SHOT } from "./time-machine-shots";

const geometry = getTimelineGeometry(
  { height: 900, width: 1440 },
  WINDOW_COUNT
);
const desk = getPose(geometry, "closing", 0, 0);
const row = getPose(geometry, "timeline", 0, 0);
const past = getPose(geometry, "timeline", 1, geometry.step);

const sample = (shot: typeof OPENING_SHOT, from = desk, to = row) =>
  Array.from({ length: 101 }, (_, index) =>
    getShotPose(shot, from, to, index / 100)
  );

const timeOf = (poses: ReturnType<typeof sample>, scale: number) =>
  poses.findIndex((pose) => pose.scale >= scale) / 100;

describe("time machine shots", () => {
  it("starts and ends square, exactly on the poses it joins", () => {
    for (const [shot, from, to] of [
      [OPENING_SHOT, desk, row],
      [CLOSING_SHOT, row, desk],
    ] as const) {
      const poses = sample(shot, from, to);
      for (const key of ["crop", "pitch", "scale", "x", "y", "yaw"] as const) {
        expect(poses[0][key]).toBeCloseTo(from[key], 9);
        expect(poses[100][key]).toBeCloseTo(to[key], 9);
      }
    }
  });

  it("turns to look down the row, whether or not it travels along it", () => {
    const poses = sample(OPENING_SHOT);
    const widest = poses.reduce((a, b) => (b.yaw > a.yaw ? b : a));

    expect(widest.yaw).toBeGreaterThan(0.4);
    expect(widest.crop).toBe(1);
  });

  it("does not look round for a desk it already faces", () => {
    const pose = getShotPose(CLOSING_SHOT, past, desk, 0.4, 0);

    expect(pose.yaw).toBeCloseTo(0, 9);
    expect(pose.pitch).toBeCloseTo(0, 9);
  });

  it("gives the car time to flash before the desk lands", () => {
    const poses = sample(CLOSING_SHOT, row, desk);
    const lead =
      (timeOf(poses, LANDING_SCALE) - timeOf(poses, APPROACH_SCALE)) *
      CLOSING_SHOT.durationMs;

    expect(lead).toBeGreaterThan(300);
    expect(lead).toBeLessThan(600);
  });
});
