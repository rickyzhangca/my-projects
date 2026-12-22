// glass-corner — corners that ease into the edges beside them, as the system's own do, rather than
// a quarter of a circle that meets them at once.
//
// FORK: not upstream's. The curve is a superellipse, the one CSS draws for `corner-shape:
// superellipse(k)` (1 is the circle), so glass, its host's CSS and what is around it share one
// edge to the pixel. Nothing here is an option: glass takes the corners its host's CSS has, and
// where a browser knows no `corner-shape`, that is a circle's in both.
//
// A corner that eases in starts further along the edge, so at the same `border-radius` it looks
// tighter. `border-radius: 1.54r; corner-shape: superellipse(1.72)` looks as round as a circle of
// radius r and follows the continuous corner of Glass HQ's liquid-glass to 0.3% of r.

/** How far a circle's corner stays from the corner of the box, on the diagonal, × its radius (and √2). */
const CIRCLE = 1 - Math.SQRT1_2

/** The curve of an element's corners: the k of its `corner-shape: superellipse(k)`, 1 for circles (and for the shapes that bend inwards, which glass has not). */
export function curveOf(style: CSSStyleDeclaration): number {
  const shape = style.getPropertyValue('corner-top-left-shape')
  if (!shape || shape === 'round') return 1
  if (shape === 'squircle') return 2
  const k = Number.parseFloat(/superellipse\((.+)\)/.exec(shape)?.[1] ?? '')
  return Number.isFinite(k) ? Math.min(Math.max(k, 1), 5) : 1
}

/** The radius of the circle that is as round as a corner of this `border-radius` and curve. */
export const roundness = (radius: number, curve: number) => (curve <= 1 ? radius : (radius * (1 - 2 ** (-1 / 2 ** curve))) / CIRCLE)

/**
 * A corner fitted to a box with `room` px (half its shorter side) for it. One that needs more keeps
 * its roundness and eases in less, down to a circle: a box as small as its corners is round.
 */
export function fitCorner(radius: number, curve: number, room: number): { radius: number; curve: number } {
  const most = Math.max(0, room)
  if (curve <= 1 || radius <= most) return { radius: Math.max(0, Math.min(radius, most)), curve: Math.max(curve, 1) }
  const reach = most / Math.max(roundness(radius, curve), 1e-6)
  return { radius: most, curve: reach <= 1 ? 1 : Math.log2(-1 / Math.log2(1 - CIRCLE / reach)) }
}

/** Points on one such corner from edge to edge, 0 to 1 along each axis from where the curve's own box begins. */
const steps = 24
const arcs = new Map<number, [number, number][]>()
const arcOf = (curve: number) => {
  let arc = arcs.get(curve)
  if (!arc) {
    const power = 2 / 2 ** curve
    arc = Array.from({ length: steps + 1 }, (_, i) => {
      const a = (i / steps) * (Math.PI / 2)
      return [Math.max(0, Math.sin(a)) ** power, Math.max(0, Math.cos(a)) ** power]
    })
    arcs.set(curve, arc)
  }
  return arc
}

/** `ctx.roundRect` with such corners. */
export function curvedRect(ctx: CanvasRenderingContext2D | Path2D, x: number, y: number, w: number, h: number, radius: number, curve: number) {
  const r = Math.min(radius, w / 2, h / 2)
  if (curve <= 1 || !(r > 0)) return ctx.roundRect(x, y, w, h, Math.max(0, r))
  const arc = arcOf(curve)
  // Clockwise from the top edge's right end.
  arc.forEach(([u, v], i) => (i ? ctx.lineTo(x + w - r + r * u, y + r - r * v) : ctx.moveTo(x + w - r, y)))
  for (const [u, v] of arc) ctx.lineTo(x + w - r + r * v, y + h - r + r * u)
  for (const [u, v] of arc) ctx.lineTo(x + r - r * u, y + h - r + r * v)
  for (const [u, v] of arc) ctx.lineTo(x + r - r * v, y + r - r * u)
  ctx.closePath()
}
