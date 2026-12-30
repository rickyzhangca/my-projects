import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { getRegisteredDeskCasters } from "@/components/lighting/desk/desk-proxies";
import { LitPaperPlane } from "@/components/lighting/plane/lit-plane";
import { PLANE_REST_ROTATE_DEG } from "@/lib/origami/origami-plane";
import {
  PLANE_LANDING_DURATION_MS,
  REST_LOCAL_POSE,
  REST_ROLL_RAD,
  sampleLandingFlight,
} from "@/lib/plane/plane-flight";
import { renderWithProviders } from "@/test-utils/test-helpers";

import { PaperPlaneCard } from "./paper-plane-card";

describe(PaperPlaneCard, () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("rotates around center so landing target matches the resting plane without a vertical jump", () => {
    const { container } = renderWithProviders(<PaperPlaneCard />);
    const planeEl = container.querySelector<HTMLElement>("[data-paper-plane]");

    expect(planeEl).not.toBeNull();
    expect(planeEl?.className).toContain("origin-center");
    expect(planeEl?.className).not.toContain("origin-top-left");

    const target = { x: 872, y: 674 };
    const finalPose = sampleLandingFlight(PLANE_LANDING_DURATION_MS, target, {
      height: 900,
      width: 1440,
    });

    expect(finalPose.x).toBe(target.x);
    expect(finalPose.y).toBe(target.y);
    expect(finalPose.z).toBe(0);
    expect(finalPose.pitch).toBe(0);
    expect(finalPose.roll).toBe(REST_ROLL_RAD);
    expect(finalPose.yaw).toBeCloseTo((PLANE_REST_ROTATE_DEG * Math.PI) / 180);
  });

  it("casts no shadow onto neighboring cards before the plane is drawn", () => {
    const before = new Set(getRegisteredDeskCasters().keys());
    const interactionRef = {
      current: {
        away: false,
        hovered: false,
        livePose: REST_LOCAL_POSE,
        pressedPose: null,
        takeoffPose: null,
      },
    };
    const { unmount } = renderWithProviders(
      <div>
        <LitPaperPlane
          interactionRef={interactionRef}
          onReady={vi.fn()}
          variant="arrowhead"
          wakeSignal={0}
        />
      </div>
    );
    // It casts its folded outline once drawn (plane-shadow-outline.ts), never
    // the rectangle of its box.
    const added = [...getRegisteredDeskCasters()].filter(
      ([element]) => !before.has(element)
    );

    expect(added).toHaveLength(1);
    expect(added[0]?.[1]()).toBeNull();

    unmount();

    expect(getRegisteredDeskCasters().size).toBe(before.size);
  });
});
