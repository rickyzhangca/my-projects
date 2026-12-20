import { easeToward, ID1_PADDLE_ORDER, ID1_TRAVEL } from "@/lib/id1";

import {
  GLOW_RATE,
  isCopyControl,
  type LitId1Props,
  TRAVEL_RATE,
} from "./lit-id1-support";

type Control = LitId1Props["active"];

/**
 * ID-1's moving parts: each paddle's drop, the mail and copy buttons' dips
 * and the screen's glow, eased toward the control under the pointer or held
 * down. The DOM legends and icons on them sink with them.
 */
export const createId1Motion = (element: HTMLElement) => {
  const legends = [
    ...element.querySelectorAll<HTMLElement>("[data-id1-legend]"),
  ];
  const copyIcon = element.querySelector<HTMLElement>("[data-id1-copy-icon]");
  const mailIcon = element.querySelector<HTMLElement>("[data-id1-mail-icon]");
  const state = {
    copyDip: 0,
    drops: [0, 0, 0] as [number, number, number],
    glow: 0,
    mailDip: 0,
  };
  const legendOffsets = ["", "", ""];
  let copyIconOffset = "";
  let mailIconOffset = "";

  const stepPaddles = (elapsed: number, current: Control, held: Control) => {
    for (const [index, paddle] of ID1_PADDLE_ORDER.entries()) {
      let target = 0;
      if (held === paddle) {
        target = ID1_TRAVEL.paddlePressed;
      } else if (current === paddle) {
        target = ID1_TRAVEL.paddleHover;
      }
      const drop = easeToward(
        state.drops[index] ?? 0,
        target,
        TRAVEL_RATE,
        elapsed
      );
      state.drops[index] = drop;
      // Subtle physical depression of the legend as the paddle tilts in plan view.
      const offset = `0 ${(drop * 0.35).toFixed(2)}px`;
      const legend = legends[index];
      if (legend && offset !== legendOffsets[index]) {
        legendOffsets[index] = offset;
        legend.style.translate = offset;
      }
    }
  };

  /** Eases every part one frame; returns the values that keep it awake. */
  const step = (elapsed: number, current: Control, held: Control) => {
    stepPaddles(elapsed, current, held);
    let mailTarget = 0;
    if (held === "mail") {
      mailTarget = ID1_TRAVEL.mailPressed;
    } else if (current === "mail") {
      mailTarget = ID1_TRAVEL.mailHover;
    }
    state.mailDip = easeToward(state.mailDip, mailTarget, TRAVEL_RATE, elapsed);
    if (mailIcon) {
      const nextMailOffset = `0 ${(state.mailDip * 0.25).toFixed(2)}px`;
      if (nextMailOffset !== mailIconOffset) {
        mailIconOffset = nextMailOffset;
        mailIcon.style.translate = nextMailOffset;
      }
    }
    let copyTarget = 0;
    if (isCopyControl(held)) {
      copyTarget = ID1_TRAVEL.copyPressed;
    } else if (isCopyControl(current)) {
      copyTarget = ID1_TRAVEL.copyHover;
    }
    state.copyDip = easeToward(state.copyDip, copyTarget, TRAVEL_RATE, elapsed);
    if (copyIcon) {
      const nextCopyOffset = `0 ${(state.copyDip * 0.25).toFixed(2)}px`;
      if (nextCopyOffset !== copyIconOffset) {
        copyIconOffset = nextCopyOffset;
        copyIcon.style.translate = nextCopyOffset;
      }
    }
    state.glow = easeToward(
      state.glow,
      current === "screen" ? 1 : 0,
      GLOW_RATE,
      elapsed
    );
    return [...state.drops, state.mailDip, state.copyDip, state.glow];
  };

  /** Puts the legends and icons back where the markup has them. */
  const reset = () => {
    for (const legend of legends) {
      legend.style.translate = "";
    }
    if (copyIcon) {
      copyIcon.style.translate = "";
    }
    if (mailIcon) {
      mailIcon.style.translate = "";
    }
  };

  return { reset, state, step };
};
