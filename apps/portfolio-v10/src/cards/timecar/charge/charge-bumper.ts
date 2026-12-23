import { getBumperLevel, type Point } from "@/lib/time-machine/flux-charge";

export const createBumperEdge = (width: number, height: number) => {
  let bumper: Point[] | undefined;
  return (alpha: Uint8Array | undefined) => {
    if (bumper || !alpha) {
      return bumper;
    }
    const edge: Point[] = [];
    for (let y = 0; y < height; y += 2) {
      for (let x = 0; x < width * 0.06; x += 1) {
        if ((alpha[y * width + x] ?? 0) >= 128) {
          edge.push({ x: x + 1.2, y });
          break;
        }
      }
    }
    const front = Math.min(...edge.map((point) => point.x));
    bumper = edge.filter((point) => point.x <= front + 2.5);
    return bumper;
  };
};

/** Its light on the steel swells and sinks, and never sputters. */
const getHum = (now: number) =>
  1 + 0.07 * Math.sin(now / 41) + 0.05 * Math.sin(now / 23 + 1.3);

export const getBumperGlow = (
  now: number,
  level: number,
  driving: boolean,
  departedAt: number,
  noseAt: number
) => {
  const base = getBumperLevel(level, driving);
  if (base <= 0) {
    return 0;
  }
  if (driving) {
    const run = (now - departedAt) / noseAt;
    return Math.min(1, 0.6 + (run / 0.35) * 0.4) * getHum(now);
  }
  return base * 0.9 * getHum(now);
};
