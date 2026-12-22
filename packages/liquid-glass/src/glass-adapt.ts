// glass-adapt — how strong a shadow glass casts for what lies under it: deeper over text and
// pictures, where its edge would be lost among theirs, fainter over a blank light page, where the
// same shadow looks like dirt.
//
// FORK: not upstream's. After `core/adapt.ts` and `render/shaders/measure.frag.glsl` of Glass HQ's
// liquid-glass (https://github.com/Glass-HQ/liquid-glass, MIT, Copyright (c) 2026 Glass HQ, unzoid
// and ktiays (UiUi)): its measures and its numbers for text and blank light. Read here from the
// picture of the page the glass already has; pictures under the glass (an icon: soft inside, but
// unlike the page around it) count as well, through the contrast.

import { clamp, lerp, smooth } from './engine'

/** × the shadow over dense text, over pictures, and over a blank light page. */
const OVER_TEXT = 2.5
const OVER_PICTURES = 1.9
const OVER_BLANK = 0.5
/** The points it looks at are this far apart (CSS px): the strokes of small text differ from one to the next. */
const STEP = 1.5
/** The most points it looks at, in whole rows: more would tell nothing new of a large panel. */
const POINTS = 20000
/** Not more often than this (ms): reading a picture back makes the page wait for the GPU, and at 160 a scroll on a slow phone lost frames to it. */
const EVERY = 400
/** While the glass is busy, how soon it is looked at again (ms). */
const RETRY = 160
/** A change of the shadow smaller than this (×) is not acted on. */
const BAND = 0.06
/** Seconds for the shadow to settle (an exponential ease's time constant). */
const SETTLE = 0.29

/** Part of a picture of the page: the box (in the picture's own px), its px per CSS px, and the colour under what the picture leaves clear. */
export type Seen = { picture: HTMLCanvasElement; x: number; y: number; width: number; height: number; scale: number; fill: string }

let ctx: CanvasRenderingContext2D | null | undefined
/** How strong a shadow is cast over this (× its own), or null where it cannot be read. */
function shadowOver({ picture, x, y, width, height, scale, fill }: Seen): number | null {
  const w = Math.round(width / scale / STEP)
  const h = Math.round(height / scale / STEP)
  if (w < 2 || h < 2) return null
  if (ctx === undefined) ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  if (!ctx) return null
  const { canvas } = ctx
  if (canvas.width < w || canvas.height < h) {
    canvas.width = Math.max(canvas.width, w)
    canvas.height = Math.max(canvas.height, h)
  }
  let data: Uint8ClampedArray
  try {
    ctx.fillStyle = fill
    ctx.fillRect(0, 0, w, h)
    // Points of the picture, not averages of it: averaged, text is an even grey.
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(picture, x, y, width, height, 0, 0, w, h)
    data = ctx.getImageData(0, 0, w, h).data
  } catch {
    // (A picture with something of another origin in it is not to be read.)
    return null
  }
  const lumaAt = (i: number) => (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255
  const skip = Math.max(1, Math.ceil((w * h) / POINTS))
  let n = 0
  let sum = 0
  let squares = 0
  let steps = 0
  for (let row = 0; row < h - 1; row += skip) {
    for (let col = 0; col < w - 1; col++) {
      const i = (row * w + col) * 4
      const l = lumaAt(i)
      n++
      sum += l
      squares += l * l
      steps += Math.abs(lumaAt(i + 4) - l) + Math.abs(lumaAt(i + 4 * w) - l)
    }
  }
  const luma = sum / n
  const contrast = Math.min(1, 2 * Math.sqrt(Math.max(0, squares / n - luma * luma)))
  const detail = Math.min(1, (2 * steps) / n)
  const text = smooth(0.1, 0.4, detail)
  const pictures = smooth(0.1, 0.4, contrast)
  const blank = smooth(0.6, 0.95, luma * (1 - text) * (1 - pictures))
  return Math.max(lerp(1, OVER_TEXT, text), lerp(1, OVER_PICTURES, pictures)) * lerp(1, OVER_BLANK, blank)
}

export type GlassCast = {
  /** How strong the shadow is now, × its own, and what it is on its way to. */
  readonly now: number
  readonly goal: number
  readonly moving: boolean
  /** The glass has a new picture of the page, or lies elsewhere on the one it has. */
  look: (seen: Seen) => void
  /** One frame of the way there. Returns true while there is some left. */
  step: (dt: number, still: boolean) => boolean
  stop: () => void
}

/** `changed` is told when the shadow is to change. While `busy` nothing is read: it would make a frame of the motion late. */
export function createCast(changed: () => void, busy?: () => boolean): GlassCast {
  let now = 1
  let goal = 1
  let first = true
  let at = -Infinity
  let seen: Seen | null = null
  let timer = 0
  const read = () => {
    timer = busy?.() ? window.setTimeout(read, RETRY) : 0
    if (timer) return
    at = performance.now()
    const next = seen && shadowOver(seen)
    seen = null
    if (next === null || (!first && Math.abs(next - goal) < BAND)) return
    goal = next
    // (The first it hears of the page is there at once: there is nothing to fade from.)
    if (first) now = goal
    first = false
    changed()
  }
  return {
    get now() {
      return now
    },
    get goal() {
      return goal
    },
    get moving() {
      return now !== goal
    },
    look: (next) => {
      seen = next
      if (timer) return
      const left = EVERY - (performance.now() - at)
      if (left <= 0) read()
      else timer = window.setTimeout(read, left)
    },
    step: (dt, still) => {
      now = still ? goal : now + (goal - now) * clamp(1 - Math.exp(-dt / SETTLE))
      if (Math.abs(goal - now) < 0.01) now = goal
      return now !== goal
    },
    stop: () => clearTimeout(timer),
  }
}
