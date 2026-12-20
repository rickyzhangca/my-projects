/**
 * Elements that cast a shadow under the desk lamp carry this attribute; its
 * value is their height above the desk in canvas px (scaled by the camera).
 */
export const LAMP_SHADOW_ATTRIBUTE = "data-lamp-shadow";

/**
 * Casters whose outline is their own rounded border box (papers, prints,
 * pills) also take a contact shadow, as a box-shadow: it depends only on
 * how far they are lifted, so it repaints on a hover or drag and stays put
 * while the lamp moves. Chained into the per-frame drop-shadow filter it
 * doubled that filter's cost, and fast sweeps dropped every fifth frame.
 */
export const LAMP_CONTACT_ATTRIBUTE = "data-lamp-contact";

/**
 * Multiplies a caster's lamp shadow opacity. Values below 1 scale the
 * caster opacity before the intensity floor. Defaults to 1.
 */
export const LAMP_DEPTH_ATTRIBUTE = "data-lamp-depth";

/**
 * A caster's shadow opacity multiplier under the lamp's `intensity` (1, or
 * more while a flare such as the time machine's plasma outshines it). The
 * flare deepens every shadow to the same darkness: multiplied by a folder's
 * own depth it reached ~5 times a sheet's, a near-black slab.
 */
export const getShadowDepth = (depth: number, intensity: number) =>
  Math.max(depth, intensity);

/**
 * Marks casters with an irregular image silhouette (e.g. swag stickers) whose
 * z = 0 shadow stays on their own blurred-alpha sprite rather than the shared
 * analytic DeskShadowPlane.
 */
export const LAMP_CUSTOM_SHADOW_ATTRIBUTE = "data-lamp-custom-shadow";

/**
 * Analytic silhouette shape for DeskShadowPlane and receiver proxy shadows
 * ("folder" for right-notched folder covers; rounded box by default).
 */
export const LAMP_SHAPE_ATTRIBUTE = "data-lamp-shape";

/**
 * Marks elements tucked inside a closed folder (folder back panel and hidden
 * or peeking stacked cards behind the cover) so they do not stack duplicate
 * shadows on top of the folder cover in DeskShadowPlane or receiver proxies.
 */
export const LAMP_TUCKED_ATTRIBUTE = "data-lamp-tucked";

/**
 * Marks translucent frosted-glass casters (e.g. Mintlify folder cover) so
 * DeskShadowPlane tints their projected shadow and renders backlit rim caustics.
 */
export const LAMP_GLASS_ATTRIBUTE = "data-lamp-glass";

/** Lamp shadow opacity multipliers for DOM casters. */
export const LAMP_DEPTH = {
  folder: 0.85,
  paper: 0.46,
} as const;

/** Heights above the desk, in canvas px, for each kind of caster. */
export const LAMP_LIFT = {
  /** Caption pills sit on the desk beside their print. */
  caption: 6,
  card: 12,
  dragged: 28,
  /** Papers tucked in a closed folder lie almost flat. */
  flatPaper: 1,
  folder: 4,
  /** The swag bag: a pouch of stickers, a few px thick when packed. */
  bag: 6,
  /** A folder's back panel lies on the desk under its papers. */
  folderBack: 2,
  /**
   * A label stuck on a folder is a sheet of paper glued flat: a fraction of a
   * px. At 1.5, Nocturne's grazing light threw its shadow ~6px at 0.66 alpha
   * and the label seemed to hover over the sleeve.
   */
  label: 0.35,
  /** The curl casts its own shadow, so only the flat sheet lifts here. */
  paper: 2,
  screenshot: 4,
  swag: 3,
} as const;

/**
 * A hovered card's shadow reach in local px. Culling reserves three times
 * this for higher flight lifts and their blur; bitmap margins follow the
 * actual blur instead.
 */
export const LAMP_SHADOW_MARGIN = 72;

export const isLampVisible = (rect: DOMRect, margin = LAMP_SHADOW_MARGIN * 3) =>
  rect.width > 0 &&
  rect.height > 0 &&
  rect.right >= -margin &&
  rect.bottom >= -margin &&
  rect.left <= window.innerWidth + margin &&
  rect.top <= window.innerHeight + margin;
