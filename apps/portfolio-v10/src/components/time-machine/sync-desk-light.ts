import { syncPausedLampNow } from "@/components/lighting/lamp/desk-lamp";

import { readDeskCovers } from "./desk/desk-covers";
import { lowerDeskItems, readDeskItems } from "./desk/desk-items";

/**
 * Relights the desk for where it is about to be: whole, square and full size,
 * with the lamp where the pointer is now. The desk was left lit by the
 * charging car; without this it came home in that light and only changed,
 * all at once, after it had landed. Its surfaces measure themselves on
 * screen, so for the length of the measurement it lies there.
 */
export const syncDeskLight = (desk: HTMLElement, isFirst: boolean) => {
  const { clipPath, transform } = desk.style;
  lowerDeskItems();
  desk.style.transform = "none";
  desk.style.clipPath = "";
  syncPausedLampNow(isFirst);
  readDeskItems(desk);
  readDeskCovers(desk);
  desk.style.transform = transform;
  desk.style.clipPath = clipPath;
};
