import { GlassLens } from "@my-projects/liquid-glass/glass-lens";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@ui-sdk/react/segmented-control";
import { useAtom, useSetAtom } from "jotai";
import {
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useRef,
  useState,
} from "react";

import { turnLight } from "@/components/lighting/lamp/light-turn";
import { colorSchemeAtom, lightingModeAtom } from "@/context/atoms";
import { resolveLightingMode } from "@/hooks/use-color-scheme";
import type { ColorScheme } from "@/lib/color-scheme";
import { tw } from "@/lib/utils";

import { sweepPlayground } from "../playground/playground-sweep";
import {
  trackPointerChoice,
  useLensTakeover,
} from "./canvas-controls-scheme-input";
import {
  LAUNCH_FROM,
  LAUNCH_HIDE,
  RESTING_PILL,
  SCHEME_CARD,
  SCHEME_LABELS,
  SCHEME_OPTION,
  SCHEME_OPTIONS,
  SCHEME_SURFACE,
  SCHEME_TABS,
} from "./canvas-controls-styles";

/**
 * Auto, light or dark as upright tabs. Light is the lit desk and dark is
 * Nocturne, and the lamp glides between them, so it shows only once the
 * lamp is running: never in browsers the lamp skips, nor where WebGPU finds
 * no adapter.
 */
export const ColorSchemeControl = () => {
  const [scheme, setScheme] = useAtom(colorSchemeAtom);
  const setLightingMode = useSetAtom(lightingModeAtom);
  const surfaceRef = useRef<HTMLDivElement | null>(null);
  /**
   * How the next change arrives. A tap travels from the option just left; a
   * drag has already carried the lens to its stop, so it lands there.
   */
  const [pointerChoice, setPointerChoice] = useState<"drag" | "tap" | null>(
    null
  );
  const isPointerChoice = pointerChoice === "tap";

  // The lens is never remounted on a day/night turn: the page's dark class
  // lands in a layout effect, before the lens measures its new stop, and
  // the kit reads the new label colour then (a local change in
  // glass-lens.tsx). Remounting it, as an earlier version did to reread
  // those colours, dropped the glass a press had opened and replayed the
  // trip from the option just left.
  const displayed = scheme;

  // The option a pressed selection is leaving, until the lens takes over.
  const [lastDisplayed, setLastDisplayed] = useState(displayed);
  const [launchFrom, setLaunchFrom] = useState<ColorScheme | null>(null);
  if (displayed !== lastDisplayed) {
    setLastDisplayed(displayed);
    setLaunchFrom(
      isPointerChoice &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? lastDisplayed
        : null
    );
  }

  const clearLaunch = useCallback(() => setLaunchFrom(null), []);
  useLensTakeover(surfaceRef, launchFrom, clearLaunch);

  const handleChange = useCallback(
    (next: ColorScheme | null) => {
      if (next === null) {
        return;
      }
      // A turn starts a frame or two later. A tap waits for it, so the lens
      // sets off in the new label colour; a dragged lens is already there,
      // and landing on an option not chosen yet it sprang back.
      if (pointerChoice === "drag") {
        setScheme(next);
      }
      // With the playground open, it turns in place behind a wave that opens
      // from the option pressed.
      const mode = resolveLightingMode(next);
      turnLight(mode, () =>
        sweepPlayground(
          () => {
            setScheme(next);
            setLightingMode(mode);
          },
          document.querySelector(
            `[aria-label="Color scheme"] [role="radio"][aria-label="${SCHEME_LABELS[next]}"]`
          )
        )
      );
    },
    [pointerChoice, setLightingMode, setScheme]
  );

  const handleKeyDownCapture = useCallback(() => setPointerChoice(null), []);

  // The kit's lens owns presses and drags (vertical since 3.4.13: the
  // selection stays put while the lens is dragged and the nearest option is
  // clicked on release). This only notes how the next change will arrive:
  // a press that travels as far as the kit's drag threshold is a drag.
  const handlePointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) =>
      trackPointerChoice(event, setPointerChoice),
    []
  );

  return (
    <div className={SCHEME_CARD}>
      <div
        className={SCHEME_SURFACE}
        data-scheme-surface=""
        onKeyDownCapture={handleKeyDownCapture}
        onPointerDown={handlePointerDown}
        ref={surfaceRef}
      >
        <SegmentedControl<ColorScheme>
          aria-label="Color scheme"
          className={tw(
            SCHEME_TABS,
            launchFrom !== null && [LAUNCH_HIDE, LAUNCH_FROM[launchFrom]]
          )}
          data-glass-host=""
          onValueChange={handleChange}
          orientation="vertical"
          value={scheme}
        >
          <GlassLens value={displayed} />
          {SCHEME_OPTIONS.map((option) => (
            <SegmentedControlItem
              aria-label={option["aria-label"]}
              className={tw(
                SCHEME_OPTION,
                displayed === option.value
                  ? "[[data-glass-traveling]_&]:text-foreground1/50 text-neutral-900 dark:text-white dark:[[data-glass-traveling]_&]:text-neutral-400"
                  : "text-foreground1/50 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white"
              )}
              key={option.value}
              value={option.value}
            >
              {displayed === option.value && (
                <span
                  aria-hidden
                  className={RESTING_PILL}
                  data-glass-highlight=""
                />
              )}
              <span className="relative z-20 flex">{option.label}</span>
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
      </div>
    </div>
  );
};
