import { initialItems } from "@/scenes/home-scene";

/** The home scene's street map, which folds before the camera returns. */
export const streetmapItem = () => {
  const streetmap = initialItems.find(
    (item) => item.kind === "single" && item.card.kind === "streetmap"
  );
  if (!streetmap) {
    throw new Error("Missing street map scene fixture");
  }
  return streetmap;
};
