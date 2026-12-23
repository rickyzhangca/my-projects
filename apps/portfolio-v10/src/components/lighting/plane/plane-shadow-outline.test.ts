import { describe, expect, it } from "vite-plus/test";

import { REST_LOCAL_POSE } from "@/lib/plane/plane-flight";

import { planeShadowCaster } from "./plane-shadow-outline";

type Motion = Parameters<typeof planeShadowCaster>[0];

describe("planeShadowCaster", () => {
  it("casts the folded outline, not the rectangle around it", () => {
    const motion = {
      activeVariant: "arrowhead",
      foldProgress: 1,
      pose: { ...REST_LOCAL_POSE, shadowOpacity: 1 },
    } as unknown as Motion;
    const caster = planeShadowCaster(motion)();
    const spans = caster.outline?.spans ?? [];

    expect(caster.shape).toBe("plane");
    expect(spans.length).toBeGreaterThan(0);
    const widths = Array.from(
      { length: spans.length / 2 },
      (_, row) => (spans[row * 2 + 1] ?? 0) - (spans[row * 2] ?? 0)
    );
    // A rectangle would be the full two units wide in every row.
    expect(Math.max(...widths)).toBeGreaterThan(1.5);
    expect(Math.min(...widths)).toBeLessThan(0.7);
  });
});
