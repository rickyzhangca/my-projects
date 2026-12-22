// glass-flex — how glass that moves gives: setting off it draws out along its way and thins across
// it, braking it gathers and swells, and it trails a little behind; then it springs back.
//
// FORK: not upstream's. Ported from `motion/deform.ts` of Glass HQ's liquid-glass
// (https://github.com/Glass-HQ/liquid-glass, MIT, Copyright (c) 2026 Glass HQ, unzoid and ktiays
// (UiUi)), on this kit's springs and for either axis. Its numbers are theirs.

import { clamp, lerp, stepSpring, type Spring } from './engine'

/** A sample every frame, but not more than 300 a second: over a shorter time the speed is mostly noise. */
const SAMPLE = 0.4 / 120
/** After a gap this long (s) the glass has been still or hidden: its speed is read anew. */
const GAP = 0.05
/** How much of each sample counts: what the pointer jitters does not reach the glass. */
const EASE = 0.3

/** `x` kept between `low` and `high`, a little past which it eases out rather than stopping short. */
const softLimit = (x: number, low: number, high: number) => {
  const edge = clamp(x, low, high)
  const tail = (high - low) / 3
  return tail > 0 ? edge + tail * Math.tanh((0.55 * (x - edge)) / tail) : edge
}

export type GlassFlex = {
  /** Its size along its way and across it, × its own, and how far it lies from its place along the way (px). */
  readonly along: number
  readonly across: number
  readonly offset: number
  /** One frame: where the glass is along its way (px), and its size along it and across it. Returns true while it still gives. */
  step: (dt: number, at: number, length: number, breadth: number) => boolean
  reset: () => void
}

export function createFlex(): GlassFlex {
  const along: Spring = { x: 1, v: 0 }
  const across: Spring = { x: 1, v: 0 }
  const drift: Spring = { x: 0, v: 0 }
  let position: number | null = null
  let velocity = 0
  let acceleration = 0
  let sampled = false
  let elapsed = 0

  const forget = (at: number | null) => {
    position = at
    velocity = acceleration = elapsed = 0
    sampled = false
  }
  const reset = () => {
    forget(null)
    along.x = across.x = 1
    drift.x = along.v = across.v = drift.v = 0
  }

  return {
    get along() {
      return along.x
    },
    get across() {
      return across.x
    },
    get offset() {
      return drift.x * along.x
    },
    reset,
    step: (dt, at, length, breadth) => {
      if (length <= 0 || breadth <= 0) {
        reset()
        return false
      }
      elapsed += dt
      // (Where it is drawn, its own trailing included.)
      const drawn = at + drift.x * along.x
      if (position === null || elapsed > GAP + 1e-9) forget(drawn)
      else if (elapsed >= SAMPLE) {
        const next = position + EASE * (drawn - position)
        const weight = sampled ? EASE : 1
        const speed = velocity + weight * ((next - position) / elapsed - velocity)
        // The change of its speed, whichever way it goes: above 0 setting off, below 0 braking.
        const change = (Math.abs(speed) - Math.abs(velocity)) / elapsed
        acceleration += weight * (change - acceleration)
        velocity = speed
        position = next
        sampled = true
        elapsed = 0
      }
      // Small glass (37 px) gives less and swings back livelier; from 70 px on it gives the most.
      const t = clamp((Math.min(length, breadth) - 37) / 33)
      const most = lerp(10, 100, t)
      const low = lerp(0.9, 0.75, t)
      const high = lerp(1.1, 1.15, t)
      const push = Math.abs(acceleration) < 0.001 ? 0 : acceleration / lerp(2000, 2500, t)
      const longest = Math.min(high, 1 + most / length)
      const thinnest = Math.max(low, 1 - most / breadth)
      const toAlong = softLimit(1 + push * (longest - 1), Math.max(low, 1 - most / length), longest)
      const toAcross = softLimit(1 + push * (thinnest - 1), thinnest, Math.min(high, 1 + most / breadth))
      const toDrift = (((1 - toAlong) * length) / 2) * (velocity < -0.001 ? -1 : 1)
      const spring = { omega: (2 * Math.PI) / lerp(0.444, 0.5, t), zeta: lerp(0.56, 0.9, t) }
      const a = stepSpring(along, toAlong, spring, dt)
      const b = stepSpring(across, toAcross, spring, dt)
      const c = stepSpring(drift, toDrift, spring, dt)
      return a || b || c
    },
  }
}
