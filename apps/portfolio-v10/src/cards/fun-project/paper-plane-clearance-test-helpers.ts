import { vi } from "vite-plus/test";

import { PLANE_HEIGHT, PLANE_WIDTH } from "@/lib/origami/origami-plane";
import { PLANE_ROTATED_AABB_WIDTH } from "@/lib/plane/plane-clearance";
import { REST_YAW_RAD } from "@/lib/plane/plane-flight-math";

const ROTATED_HEIGHT =
  PLANE_WIDTH * Math.abs(Math.sin(REST_YAW_RAD)) +
  PLANE_HEIGHT * Math.abs(Math.cos(REST_YAW_RAD));

interface ItemSpec {
  id: string;
  rect: DOMRect;
  repulsionTransform?: string;
  zIndex: number;
}

export const createScene = (planeZ: number, others: readonly ItemSpec[]) => {
  const scene = document.createElement("div");
  const planeItem = document.createElement("div");
  planeItem.className = "canvas-entrance-item";
  planeItem.dataset.canvasItemId = "fun-projects-stack";
  planeItem.style.zIndex = String(planeZ);
  const planeEl = document.createElement("div");
  planeEl.dataset.paperPlane = "";
  vi.spyOn(planeEl, "getBoundingClientRect").mockReturnValue(
    new DOMRect(500, 400, PLANE_ROTATED_AABB_WIDTH, ROTATED_HEIGHT)
  );
  planeItem.append(planeEl);
  scene.append(planeItem);

  for (const spec of others) {
    const item = document.createElement("div");
    item.className = "canvas-entrance-item";
    item.dataset.canvasItemId = spec.id;
    item.style.zIndex = String(spec.zIndex);
    const outer = document.createElement("div");
    if (spec.repulsionTransform) {
      outer.style.transform = spec.repulsionTransform;
    }
    const face = document.createElement("div");
    face.dataset.deskFace = "";
    vi.spyOn(face, "getBoundingClientRect").mockReturnValue(spec.rect);
    outer.append(face);
    item.append(outer);
    scene.append(item);
  }

  document.body.append(scene);
  return planeEl;
};
