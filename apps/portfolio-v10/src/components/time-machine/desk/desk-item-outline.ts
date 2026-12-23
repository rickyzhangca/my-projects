import {
  type DeskProxy,
  LAMP_CAUSTIC_ATTRIBUTE,
  parseCausticColor,
} from "@/components/lighting/desk/desk-proxies";
import { LAMP_SHADOW_ATTRIBUTE } from "@/components/lighting/lamp/lamp-shadows";

/** What the time machine needs to know of an item lying on the desk. */
export type ItemOutline = Pick<
  DeskProxy,
  | "causticB"
  | "causticG"
  | "causticR"
  | "cosA"
  | "cx"
  | "cy"
  | "halfH"
  | "halfW"
  | "radius"
  | "shape"
  | "sinA"
  | "zIndex"
>;

const FULL = 50;

const getBody = (root: HTMLElement) =>
  root.querySelector<HTMLElement>(`[${LAMP_CAUSTIC_ATTRIBUTE}]`) ??
  root.querySelector<HTMLElement>(`[${LAMP_SHADOW_ATTRIBUTE}]`) ??
  [...root.querySelectorAll<HTMLElement>("*")].find(
    ({ offsetHeight, offsetWidth }) => offsetHeight > 0 && offsetWidth > 0
  );

/** An item's outline off the page itself, where no lamp has measured it. */
export const measureItem = (root: HTMLElement): ItemOutline | null => {
  const body = getBody(root);
  const box = body?.getBoundingClientRect();
  if (!(body && box && box.width > 0 && box.height > 0)) {
    return null;
  }
  const corner = getComputedStyle(body).borderTopLeftRadius;
  const size = Number.parseFloat(corner) || 0;
  const caustic = parseCausticColor(body.getAttribute(LAMP_CAUSTIC_ATTRIBUTE));
  return {
    causticB: caustic?.[2],
    causticG: caustic?.[1],
    causticR: caustic?.[0],
    cosA: 1,
    cx: box.x + box.width / 2,
    cy: box.y + box.height / 2,
    halfH: box.height / 2,
    halfW: box.width / 2,
    radius: corner.endsWith("%")
      ? (Math.min(size, FULL) / 100) * box.width
      : size * (box.width / (body.offsetWidth || box.width)),
    shape: caustic ? "folder" : "box",
    sinA: 0,
    zIndex: Number(getComputedStyle(root).zIndex) || 0,
  };
};
