// FORK: not in upstream. The bend all our glass has unless told otherwise: a rounded bezel
// (GlassOptics.bendMode `bezel`), in place of upstream's `edge` for a layer, `radial` for a card
// and the plain lens of the tabs. Each keeps its upstream look: `bendMode: 'edge'` or `'radial'`,
// and `bezel: false` for a popup's surface, its control and a lens.

/** Controls, and any GlassLayer. No light on the rim: on a white panel it would wipe out the line that shows their edge. */
export const BEZEL = { refraction: 2.6, dispersion: 0.5, rimShine: 0 }

/** What holds content: a GlassCard, and the surface of a popup. */
export const SURFACE_BEZEL = { refraction: 2.6, dispersion: 0.6, rimShine: 0.7 }

/** The travelling lens of tabs (see GlassLensBezel). */
export const LENS_BEZEL = { depth: 0.5, most: 14, pull: 0.7, split: 0.1, shine: 0.5 }

/** How wide the bezel is, in px, on glass whose shorter side is `side`, where no depth is given. */
export const bezelWidth = (side: number) => Math.min(0.3 * side, 36)
