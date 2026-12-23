import { describe, expect, it } from "vite-plus/test";

import { getPlaneSilhouette } from "./paper-plane-outline";
import { getPaperPlaneProjection } from "./paper-plane-projection";

describe("paper plane fallback projection", () => {
  it("projects both folded models into visible, textured facets", () => {
    for (const variant of ["arrowhead", "basic-dart"] as const) {
      const panels = getPaperPlaneProjection(variant);
      const faces = panels.flatMap((panel) => panel.faces);
      const silhouette = getPlaneSilhouette(variant);

      expect(panels.length).toBeGreaterThan(1);
      expect(faces.length).toBeGreaterThan(10);
      expect(silhouette.split(" ").length).toBeGreaterThan(4);
      expect(faces.every((face) => face.transform.startsWith("matrix("))).toBe(
        true
      );
      expect(
        faces.every((face) =>
          face.points.every(
            ({ x, y }) => Number.isFinite(x) && Number.isFinite(y)
          )
        )
      ).toBe(true);
    }
  });
});
