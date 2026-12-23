import {
  angleDelta,
  clamp,
  evalCatmullRom,
  REST_YAW_RAD,
  smoothstep,
  type Waypoint3D,
} from "./plane-flight-math";
import type { ScreenPoint, ViewportSize } from "./plane-flight-types";

interface DescentStart extends ScreenPoint {
  /** Px per second on the screen. */
  speed: number;
  yaw: number;
}

/** Table entries per waypoint, and over the time the way takes. */
const PATH_STEPS = 8;
const TIME_STEPS = 80;
/** The least of a turn the plane makes in a full descent, and its seconds. */
const LEAST_TURN = Math.PI * 0.95;
const FULL_SECONDS = 4.2;
const TURN_STEP = Math.PI * 0.12;

const mix = (a: number, b: number, share: number) => a + (b - a) * share;
const toPoint = (x: number, y: number): Waypoint3D => ({ x, y, z: 0 });

/** Where `value` falls in a rising table, in entries. */
const findIn = (table: readonly number[], value: number) => {
  let low = 0;
  let high = table.length - 1;
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    if (table[middle] <= value) {
      low = middle;
    } else {
      high = middle;
    }
  }
  const span = table[high] - table[low];
  return low + (span > 0 ? clamp((value - table[low]) / span, 0, 1) : 0);
};

/** The runway behind `target`, and the last turn, which runs straight onto it. */
const getLastTurn = (target: ScreenPoint, { height, width }: ViewportSize) => {
  const [dx, dy] = [Math.cos(REST_YAW_RAD), Math.sin(REST_YAW_RAD)];
  const runway = Math.min(width * 0.2, 210);
  const start = { x: target.x - runway * dx, y: target.y - runway * dy };
  const radius = clamp(
    Math.min(start.x * 0.72, start.y * 0.46, Math.min(width, height) * 0.29),
    90,
    320
  );
  return {
    angle: Math.atan2(-dx, -dy),
    center: { x: start.x + radius * dy, y: start.y - radius * dx },
    radius,
    start,
  };
};

/**
 * The way home on the screen: a spiral on round the way the plane already
 * turns, closing into the circle that ends on the runway. A plane with little
 * left to turn goes once more round, or it would hang about there until the
 * camera caught up.
 */
export const getDescentWaypoints = (
  from: ScreenPoint,
  target: ScreenPoint,
  viewport: ViewportSize,
  seconds: number
): Waypoint3D[] => {
  const { height, width } = viewport;
  const middle = { x: width / 2, y: height / 2 };
  const [rx, ry] = [width * 0.34, height * 0.33];
  const [ox, oy] = [(from.x - middle.x) / rx, (middle.y - from.y) / ry];
  const reach = Math.hypot(ox, oy);
  const angle = Math.atan2(oy, ox);
  const last = getLastTurn(target, viewport);
  const least = LEAST_TURN * Math.min(1, seconds / FULL_SECONDS);
  let turn = (last.angle - angle + 4 * Math.PI) % (2 * Math.PI);
  if (turn < least) {
    turn += 2 * Math.PI;
  }
  const count = Math.max(2, Math.round(turn / TURN_STEP));
  const round = Array.from({ length: count + 1 }, (_, i) => {
    const share = smoothstep(0, 1, i / count);
    // Out to a full round first: a tight one flown fast is a pirouette.
    const out = mix(reach, 1, smoothstep(0, 0.5, i / count));
    const a = angle + (turn * i) / count;
    return toPoint(
      mix(middle.x, last.center.x, share) +
        Math.cos(a) * mix(rx * out, last.radius, share),
      mix(middle.y, last.center.y, share) -
        Math.sin(a) * mix(ry * out, last.radius, share)
    );
  });
  return [
    ...round,
    toPoint((last.start.x + target.x) / 2, (last.start.y + target.y) / 2),
    toPoint(target.x, target.y),
  ];
};

/** Px flown at even times: off at `from`, up to one pace, and slowly down. */
const getTravel = (length: number, seconds: number, from: number) => {
  const mean = length / seconds;
  const speed = Math.min(from, mean * 2.5);
  const start: number[] = [];
  const pace: number[] = [];
  for (let i = 0; i < TIME_STEPS; i += 1) {
    const t = (i + 0.5) / TIME_STEPS;
    const taken = smoothstep(0, 0.34, t);
    start.push(speed * (1 - taken));
    pace.push(taken * (1 - 0.9 * smoothstep(0.5, 1, t)));
  }
  const sum = (values: readonly number[]) =>
    values.reduce((total, value) => total + value, 0);
  const top = (mean * TIME_STEPS - sum(start)) / sum(pace);
  const flown = [0];
  for (let i = 0; i < TIME_STEPS; i += 1) {
    flown.push(flown[i] + ((start[i] + pace[i] * top) * seconds) / TIME_STEPS);
  }
  return flown;
};

/** A smooth flight from `from` to the desk plane's place in `seconds`. */
export const createDescent = (
  from: DescentStart,
  target: ScreenPoint,
  viewport: ViewportSize,
  seconds: number
) => {
  const way = getDescentWaypoints(from, target, viewport, seconds);
  // A point before the first and one past the last set the headings there.
  const lead = 2 * Math.hypot(way[1].x - from.x, way[1].y - from.y);
  const before = way.at(-2) ?? from;
  const run = 2 * Math.hypot(target.x - before.x, target.y - before.y);
  const points = [
    toPoint(
      way[1].x - lead * Math.cos(from.yaw),
      way[1].y - lead * Math.sin(from.yaw)
    ),
    ...way,
    toPoint(
      before.x + run * Math.cos(REST_YAW_RAD),
      before.y + run * Math.sin(REST_YAW_RAD)
    ),
  ];
  const last = points.length - 1;
  const at = (index: number) => evalCatmullRom(points, (1 + index) / last);

  const lengths = [0];
  let { pos } = at(0);
  for (let i = 1; i <= (way.length - 1) * PATH_STEPS; i += 1) {
    const next = at(i / PATH_STEPS).pos;
    lengths.push(lengths[i - 1] + Math.hypot(next.x - pos.x, next.y - pos.y));
    pos = next;
  }
  const length = lengths.at(-1) ?? 0;
  const travel = getTravel(length, seconds, from.speed);
  const sample = (distance: number) => {
    const { pos: point, vel } = at(findIn(lengths, distance) / PATH_STEPS);
    return { point, yaw: Math.atan2(vel.y, vel.x) };
  };

  /** Where the plane is `t` of the time in, its heading and its turn per px. */
  return (t: number) => {
    const place = clamp(t, 0, 1) * TIME_STEPS;
    const i = Math.min(TIME_STEPS - 1, Math.floor(place));
    const distance = mix(travel[i], travel[i + 1], place - i);
    const { point, yaw } = sample(distance);
    // Taken over a stretch, as a real plane takes a while to lean over.
    const reach = length * 0.05;
    const [back, ahead] = [
      Math.max(0, distance - reach),
      Math.min(length, distance + reach),
    ];
    const curvature =
      angleDelta(sample(back).yaw, sample(ahead).yaw) / (ahead - back);
    return { curvature, x: point.x, y: point.y, yaw };
  };
};
