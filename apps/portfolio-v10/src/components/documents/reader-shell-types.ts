import type { Transition } from "motion/react";
import type { ReactNode } from "react";

import { SPRING_PRESETS } from "@/lib/animation";

/**
 * Closing from further down than this, the reader text fades out while the
 * page slides back, done before the paper crossfades with the card (about a
 * tenth of a second in). A nudge this small slides home in time.
 */
export const RETURN_FADE_MIN_SCROLL = 16;
export const RETURN_FADE = { duration: 0.1, ease: "easeOut" } as const;

/**
 * The sheet behind a projected reader covers the whole window and has no edge
 * of its own: the desk fades out under it exactly as far as the paper has
 * grown, being on the paper's own spring. One that spread from the paper cut
 * across the folders in a hard line. Closing, it clears a little ahead of the
 * paper, whose crossfade with the card must not happen under a veil.
 */
export const BACKDROP_FADE_IN = SPRING_PRESETS.smooth;
export const BACKDROP_FADE_OUT = SPRING_PRESETS.quick;

export interface ReaderShellProps {
  actions?: ReactNode;
  backdropExitDelay?: number;
  backdropTransition?: Transition;
  children: ReactNode;
  className?: string;
  clipDuringLayout?: boolean;
  contentLayoutId?: string;
  isOpen: boolean;
  layoutId?: string;
  onClose: (method?: "button" | "keyboard" | "outside_click") => void;
  onExitComplete?: () => void;
  paperAspectRatio?: number;
  /** Escape returns focus without Base UI forcing a visible focus ring. */
  suppressEscapeFocusRing?: boolean;
  title: string;
}
