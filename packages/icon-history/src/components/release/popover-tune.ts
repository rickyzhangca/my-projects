import type { GlassMorphTune } from "@my-projects/liquid-glass/glass-popup";

import { GLASS } from "../../lib/glass.ts";

const PANEL_W = 320;
const WIDE_W = 480; // two icons side by side, each about twice the grid's
export const EDGE = 12;
/** How wide a card is, as ReleaseCard sets it: `wide` when it compares two icons, and never wider than the window. */
export const panelWidth = (wide: boolean) =>
  Math.min(wide ? WIDE_W : PANEL_W, innerWidth - 2 * EDGE);
export const GLASS_MORPH: GlassMorphTune = {
  card: GLASS,
  shadowAdapt: 1, // deeper over icons and text, fainter over blank page
  cornerStart: 22, // a 96 px icon's corner
  seed: 1,
  // Popover's springs, calmed: the side that grows the most without a bounce, the other with a hint
  // of one (about 1.5%, where Popover's own 0.58 shook visibly on a card far from its icon), played
  // at 2.2 × rather than quick's 3.4 ×. The control is not thrown at the press.
  openSpeed: 20,
  openDamping: 1,
  crossSpeed: 17,
  crossDamping: 0.8,
  pace: { open: 2.2, close: 2.08 },
  kick: 0,
  firstStep: 1 / 60,
  contentFade: 0.12,
  contentLight: 0, // no flash of light over the icon as the card opens
  contentBlur: 0, // the hero stays sharp: it is the icon
  zoom: 1,
  drop: 10,
  openDelay: 0,
  dropDelay: 0.04,
  // Closing goes straight back into the icon on one spring, the contents shrinking with the card
  // as they fade, rather than replaying the opening's settling bounce first.
  closeSoft: 1,
  closeFade: 0.2,
  landAt: 0.015, // close enough that the hero is on the icon, pixel for pixel
  // The card fades in over the first 22% of its way out of the icon and out over the last of the
  // way back, gone as it lands.
  edgeFade: 0.22,
  keyMotion: true, // from the keyboard too it opens and closes with its motion, not at once
};
/** The same out of an icon that fills its picture, drawn at 77 px (useIconSize). */
export const EDGE_MORPH: GlassMorphTune = { ...GLASS_MORPH, cornerStart: 17.6 };
// The slide between a merged cell's icons: a critically damped spring (rad/s), about 300 ms.
export const SLIDE = 22;
