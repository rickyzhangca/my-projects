import { showDeskPastPage } from "@/components/lighting/desk/desk-flight";
import {
  getSquirclePath,
  getWindowRect,
  WINDOW_RADIUS_PX,
} from "@/lib/time-machine/time-machine";
import { toScreen } from "@/lib/time-machine/time-machine-camera";

import { lowerDeskItems, raiseDeskItems } from "../desk/desk-items";
import { VEIL_OPACITY } from "../time-machine-constants";
import { getPushedRect } from "../time-machine-helpers";
import type { FrameEnv, FrameValues } from "./time-machine-frame-types";

export const writeFramePresent = (env: FrameEnv, fv: FrameValues) => {
  const { canvas, geometry, glassScene, viewport } = env;
  const {
    crop,
    from,
    getLift,
    place,
    push,
    radius,
    scale,
    timelineLight,
    view,
  } = fv;
  // The present: the whole canvas, cropped to its window as it shrinks.
  const presentRect = getPushedRect(geometry, 0, from, push);
  const presentShift = presentRect.x - getWindowRect(geometry, 0).x;
  const presentLift = getLift(0, toScreen(viewport, view, presentRect), {
    height: presentRect.height * scale,
    width: presentRect.width * scale,
  });
  const canvasOrigin = presentLift.place(
    toScreen(viewport, view, { x: presentShift, y: 0 })
  );
  if (fv.isOverDesk) {
    raiseDeskItems(fv.lens);
  } else {
    lowerDeskItems();
  }
  const presentInset = crop * geometry.padding;
  const presentBottomInset = crop * geometry.bottomPadding;
  const presentScale = scale * presentLift.grow;
  if (canvas) {
    // Seen from the side the desk goes on past the page (time-machine.css).
    if (canvas.hasAttribute("data-desk-open") !== fv.isOverDesk) {
      canvas.toggleAttribute("data-desk-open", fv.isOverDesk);
      showDeskPastPage(canvas, fv.isOverDesk);
    }
    canvas.style.transform = place(
      { x: presentShift, y: 0 },
      canvasOrigin,
      presentLift.grow
    );
    canvas.style.clipPath =
      crop <= 0 && Math.abs(scale - 1) < 1e-4
        ? ""
        : `path("${getSquirclePath(
            {
              height: viewport.height - presentInset - presentBottomInset,
              width: viewport.width - presentInset * 2,
              x: presentInset,
              y: presentInset,
            },
            // Grows with the crop, so the corners round in as it shrinks.
            crop * radius
          )}")`;
  }
  const [presentGlass] = glassScene.windows;
  presentGlass.x = canvasOrigin.x + presentInset * presentScale;
  presentGlass.y = canvasOrigin.y + presentInset * presentScale;
  presentGlass.width = (viewport.width - presentInset * 2) * presentScale;
  presentGlass.height =
    (viewport.height - presentInset - presentBottomInset) * presentScale;
  presentGlass.radius = crop * WINDOW_RADIUS_PX * presentLift.grow;
  presentGlass.veilOpacity =
    VEIL_OPACITY * timelineLight * (1 - presentLift.light);
  return presentLift;
};
