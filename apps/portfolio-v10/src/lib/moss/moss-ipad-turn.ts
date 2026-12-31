import { fromVector, LEVEL, multiply, type Rotation } from "./moss-rotation";

/**
 * Turning the iPad by its body, like a heavy sign on a post: a sideways drag
 * swings it about its upright axis, an up or down one only tips it a little.
 * It never rolls, so its picture is never upside down. The further it goes the
 * harder it pulls back; its back takes a long, deliberate drag. Let go, it
 * settles home.
 */
interface MossTurnState {
  active: boolean;
  /** Radians the hand has pulled, before the resistance. */
  pull: Pair;
  rotation: Rotation;
  /** Radians per second. */
  speed: Pair;
  /** Where the iPad is: tipped about x, then swung about y (radians). */
  turned: Pair;
}

type Pair = readonly [tip: number, swing: number];

const RAD_PER_PX = 0.0024;
/** The farthest a drag could ever take it (radians). */
const LIMITS: Pair = [0.28, 2.8];
/** How closely it follows the hand (1/s): slow enough to feel its weight. */
const FOLLOW_RATE = 16;
/** The most of the hand's speed it keeps when let go (rad/s). */
const MAX_SPEEDS: Pair = [0.5, 2];
/** The way home: its speed (rad/s) and damping, just under critical. */
const HOME_RATE = 6.5;
const HOME_DAMPING = 0.88;
const REST_ANGLE = 0.0005;
const REST_SPEED = 0.006;
/** Longest step the spring is worked out in (seconds). */
const MAX_STEP = 1 / 240;

const each = (
  pair: Pair,
  change: (value: number, axis: 0 | 1) => number
): Pair => [change(pair[0], 0), change(pair[1], 1)];

const isStill = (pair: Pair, below: number) =>
  pair.every((value) => Math.abs(value) < below);

export const createMossTurn = (): MossTurnState => ({
  active: false,
  pull: [0, 0],
  rotation: LEVEL,
  speed: [0, 0],
  turned: [0, 0],
});

export const isMossTurned = ({ rotation }: MossTurnState) => rotation !== LEVEL;

/** Takes hold of the iPad where it is, also on its way home. */
export const grabMossTurn = (turn: MossTurnState) => {
  turn.active = true;
  turn.speed = [0, 0];
  turn.pull = each(turn.turned, (angle, axis) => {
    const limit = LIMITS[axis];
    const share = Math.max(-0.99, Math.min(0.99, angle / limit));
    return Math.atanh(share) * limit;
  });
};

export const pullMossTurn = (turn: MossTurnState, dx: number, dy: number) => {
  const [tip, swing] = turn.pull;
  turn.pull = [tip - dy * RAD_PER_PX, swing + dx * RAD_PER_PX];
};

const place = (turn: MossTurnState, turned: Pair) => {
  turn.turned = turned;
  const [tip, swing] = turned;
  turn.rotation = multiply(fromVector(tip, 0, 0), fromVector(0, swing, 0));
};

const getHeld = ({ pull }: MossTurnState) =>
  each(pull, (value, axis) => LIMITS[axis] * Math.tanh(value / LIMITS[axis]));

const isAtHand = (turn: MossTurnState) => {
  const held = getHeld(turn);
  return isStill(
    each(turn.turned, (angle, axis) => held[axis] - angle),
    REST_ANGLE
  );
};

const follow = (turn: MossTurnState, reduced: boolean, dt: number) => {
  if (isAtHand(turn)) {
    turn.speed = [0, 0];
    return;
  }
  const ease = reduced ? 1 : 1 - Math.exp(-FOLLOW_RATE * dt);
  const from = turn.turned;
  const held = getHeld(turn);
  place(
    turn,
    each(from, (angle, axis) => angle + (held[axis] - angle) * ease)
  );
  turn.speed = each(turn.turned, (angle, axis) => {
    const most = MAX_SPEEDS[axis];
    return Math.max(-most, Math.min(most, (angle - from[axis]) / dt));
  });
};

const settle = (turn: MossTurnState, h: number) => {
  const drag = Math.exp(-2 * HOME_DAMPING * HOME_RATE * h);
  turn.speed = each(
    turn.speed,
    (speed, axis) => (speed - turn.turned[axis] * HOME_RATE ** 2 * h) * drag
  );
  turn.turned = each(
    turn.turned,
    (angle, axis) => angle + turn.speed[axis] * h
  );
};

/** Moves the iPad on by `dt` seconds. */
export const stepMossTurn = (
  turn: MossTurnState,
  reduced: boolean,
  dt: number
) => {
  if (turn.active) {
    follow(turn, reduced, dt);
    return;
  }
  if (!isMossTurned(turn)) {
    return;
  }
  const steps = Math.ceil(dt / MAX_STEP);
  for (let i = 0; i < steps; i += 1) {
    settle(turn, dt / steps);
  }
  const isHome =
    isStill(turn.turned, REST_ANGLE) && isStill(turn.speed, REST_SPEED);
  if (reduced || isHome) {
    Object.assign(turn, createMossTurn());
  } else {
    place(turn, turn.turned);
  }
};

/** Whether the iPad lies still, at home or held. */
export const isMossTurnSettled = (turn: MossTurnState) =>
  turn.active ? isAtHand(turn) : !isMossTurned(turn);
