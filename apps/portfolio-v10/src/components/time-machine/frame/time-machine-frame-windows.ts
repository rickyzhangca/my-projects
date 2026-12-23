import { smoothstep } from "@/lib/math";
import {
  getSquirclePath,
  WINDOW_RADIUS_PX,
} from "@/lib/time-machine/time-machine";
import { toScreen } from "@/lib/time-machine/time-machine-camera";

import {
  RIM_OPACITY,
  TIMELINE_CONTROLS_GAP_PX,
  VEIL_OPACITY,
  WINDOW_COUNT,
} from "../time-machine-constants";
import { getPushedRect, toTransform } from "../time-machine-helpers";
import type { writeFramePresent } from "./time-machine-frame-present";
import type { FrameEnv, FrameValues } from "./time-machine-frame-types";

const OFF_SCREEN = "translateX(-400vw)";

export const writeFrameWindows = (
  env: FrameEnv,
  fv: FrameValues,
  presentLift: ReturnType<typeof writeFramePresent>
) => {
  const {
    buttonsRef,
    geometry,
    glassScene,
    labelsRef,
    rimsRef,
    shadowsRef,
    veilsRef,
    viewport,
    windowsRef,
  } = env;
  const {
    chrome,
    crop,
    from,
    getFade,
    getLift,
    isOverDesk,
    motionShare,
    opened,
    place: placePlane,
    push,
    radius,
    scale,
    timelineLight,
    view,
  } = fv;
  const windowPath = getSquirclePath(
    { ...geometry.window, x: 0, y: 0 },
    radius
  );
  const windowClip = `path("${windowPath}")`;
  for (let index = 0; index < WINDOW_COUNT; index += 1) {
    const rect = getPushedRect(geometry, index, from, push);
    const origin = toScreen(viewport, view, rect);
    const width = rect.width * scale;
    const height = rect.height * scale;
    const { grow, light, place } =
      index === 0 ? presentLift : getLift(index, origin, { height, width });
    const lifted = place(origin);
    // Over the desk, the room's windows are only seen through the slice.
    const transform =
      isOverDesk && index > 0 ? OFF_SCREEN : placePlane(rect, lifted, grow);
    if (index > 0) {
      const windowGlass = glassScene.windows[index];
      windowGlass.x = lifted.x;
      windowGlass.y = lifted.y;
      windowGlass.width = width * grow;
      windowGlass.height = height * grow;
      windowGlass.radius = WINDOW_RADIUS_PX * grow;
      windowGlass.veilOpacity = VEIL_OPACITY * timelineLight * (1 - light);
    }
    const element = windowsRef.current[index];
    if (element) {
      element.style.transform = transform;
      element.style.clipPath = windowClip;
    }
    const button = buttonsRef.current[index];
    if (index === 0 && button) {
      // The canvas is inert; this takes the present's clicks and holds
      // its veil and rim, in the same world units as the past windows.
      button.style.transform = transform;
      button.style.clipPath =
        timelineLight > 0
          ? `path("${getSquirclePath(
              { ...geometry.window, x: 0, y: 0 },
              crop * radius
            )}")`
          : "";
    }
    const veil = veilsRef.current[index];
    if (veil) {
      // Turned, the row runs off into the dark: the further, the dimmer.
      const lit =
        (1 - VEIL_OPACITY * timelineLight * (1 - light)) *
        (1 - getFade(index, rect) * crop);
      // The present's is cut to its window, which the desk is still being
      // cropped to: any sooner, it would leave a brighter frame around it.
      const fits = index === 0 ? smoothstep(0.85, 1, crop) : 1;
      veil.style.opacity = String((1 - lit) * fits);
    }
    const rim = rimsRef.current[index];
    if (rim) {
      const rimOpacity = RIM_OPACITY * timelineLight * light;
      rim.style.opacity = String(rimOpacity);
      const path = rim.firstElementChild;
      if (rimOpacity > 1e-3 && path) {
        // Half the stroke falls outside the clip: a 1px line on screen.
        if (index === 0) {
          path.setAttribute(
            "d",
            getSquirclePath({ ...geometry.window, x: 0, y: 0 }, crop * radius)
          );
          path.setAttribute("stroke-width", String(2 / (scale * grow)));
        } else {
          path.setAttribute("d", windowPath);
          path.setAttribute("stroke-width", String(2 / (scale * grow)));
        }
      }
    }
    const shadow = shadowsRef.current[index];
    if (shadow) {
      shadow.style.transform = transform;
      shadow.style.opacity = String(timelineLight * light * motionShare);
    }
    const label = labelsRef.current[index];
    if (label) {
      label.style.transform = toTransform(
        origin.x + width / 2,
        origin.y + height + TIMELINE_CONTROLS_GAP_PX,
        1
      );
      label.style.setProperty("--lift", String(light));
      const span = label.firstElementChild as HTMLElement | null;
      if (span) {
        // Softly dissolves the date label out before the close glass
        // gathers in its slot, and brings it back as the glass widens away.
        // While the camera is turned there is no label at all.
        const labelT = (1 - smoothstep(0, 0.34, opened)) * chrome;
        span.style.opacity = String(labelT);
        const activeMorph = labelT > 1e-3 && labelT < 0.999;
        span.style.filter = activeMorph
          ? `blur(${((1 - labelT) * 4).toFixed(2)}px)`
          : "";
        span.style.transform = activeMorph
          ? `scale(${(0.88 + 0.12 * labelT).toFixed(4)})`
          : "";
      }
    }
  }
};
