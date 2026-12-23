import type { Point } from "@/lib/moss/moss-dock-drag";

import { prefersReducedMotion } from "../moss-world-environment";
import { createDockCarry } from "./moss-dock-carry";
import { createDockLayout } from "./moss-dock-layout";

/** Gap between a label's tip and the top of its icon. */
const LABEL_GAP = 6;

interface DockLoopOptions {
  getDock: () => HTMLElement | null;
  getLabel: () => HTMLElement | null;
  /** An icon that was put down has reached its place. */
  onLanded: () => void;
  /** The dock has been laid out in the frame that began at `now`. */
  onLayout: (now: number) => void;
}

const getButtons = (dock: HTMLElement) => [
  ...dock.querySelectorAll<HTMLElement>("[data-moss-dock-item]"),
];

/**
 * The dock's one frame loop: it lays the icons out around the pointer
 * (`createDockLayout`) and carries one that is being moved
 * (`createDockCarry`). Everything goes straight to the buttons, and it sleeps
 * when still.
 */
export const createDockLoop = ({
  getDock,
  getLabel,
  onLanded,
  onLayout,
}: DockLoopOptions) => {
  const carry = createDockCarry();
  const layout = createDockLayout();
  let pointerX: number | null = null;
  /** The icon the label names, as its `data-moss-dock-item`. */
  let labelled: string | null = null;
  let frame: number | null = null;
  let lastMs: number | null = null;

  const placeLabel = (buttons: HTMLElement[]) => {
    const bubble = getLabel();
    const button = buttons.find(
      ({ dataset }) => dataset.mossDockItem === labelled
    );
    // An icon that is picked up leaves its label behind to fade.
    if (bubble && button && button !== carry.getButton()) {
      const x = button.offsetLeft + button.offsetWidth / 2;
      const y = button.offsetTop - LABEL_GAP;
      bubble.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) translate(-50%, -100%)`;
    }
  };

  const layOut = (dock: HTMLElement, buttons: HTMLElement[], dt: number) => {
    const carried = carry.getButton();
    return layout.layOut({
      dock,
      dt,
      gaps: carry.getGaps(),
      icons: buttons.filter((button) => button !== carried),
      pointerX: carry.isClear() ? null : pointerX,
    });
  };

  const step = (now: number) => {
    frame = null;
    const dock = getDock();
    if (!dock) {
      return;
    }
    const dt = Math.max(
      1 / 120,
      Math.min(0.05, (now - (lastMs ?? now)) / 1000)
    );
    lastMs = now;
    const buttons = getButtons(dock);
    // Without motion the icons still make room, all at once.
    const carryDt = prefersReducedMotion() ? 1 : dt;
    const isParting = carry.part(carryDt);
    const { isMoving, shown } = layOut(dock, buttons, dt);
    const icon = carry.follow(shown, pointerX, carryDt, isParting);
    if (icon.landed) {
      layout.setScale(icon.landed.button, icon.landed.scale);
      layOut(dock, buttons, 0);
      onLanded();
    }
    placeLabel(buttons);
    if (isMoving || isParting || icon.isMoving) {
      wake();
    } else if (frame === null) {
      lastMs = null;
    }
    onLayout(now);
  };

  const wake = () => {
    frame ??= requestAnimationFrame(step);
  };

  return {
    drop: (isCancelled: boolean) => {
      wake();
      return carry.drop(isCancelled);
    },
    isCarrying: () => carry.getButton() !== null,
    isHeld: carry.isHeld,
    label: (item: string | null) => {
      labelled = item ?? labelled;
      wake();
    },
    lift: (button: HTMLElement, grab: Point, pointer: Point) => {
      const dock = getDock();
      if (dock) {
        // One still on its way down is put down first.
        carry.settle();
        const buttons = getButtons(dock);
        carry.lift(
          { button, grab, scale: layout.getScale(button) },
          pointer,
          buttons.indexOf(button),
          buttons.length
        );
        wake();
      }
    },
    move: (pointer: Point) => {
      carry.move(pointer);
      wake();
    },
    point: (x: number | null) => {
      if (pointerX !== x) {
        pointerX = x;
        wake();
      }
    },
    stop: () => {
      if (frame !== null) {
        cancelAnimationFrame(frame);
        frame = null;
      }
    },
  };
};
