import { getLiveCasterHeight } from "../desk/desk-proxies";
import { LAMP_LIFT, LAMP_SHADOW_ATTRIBUTE } from "../lamp/lamp-shadows";
import {
  between,
  CURL_REFERENCE_SIZE,
  MIN_CURL_SCALE,
  PAPER_STOCKS,
  type PaperKind,
  pickCorner,
} from "./lit-paper-stock";

/**
 * How one sheet happens to lie: its grain offset, the corner that curls and
 * how far. Each sheet lies a little differently; small ones curl less.
 */
export const laySheet = (kind: PaperKind, element: HTMLElement) => {
  const stock = PAPER_STOCKS[kind];
  const seed = { x: between(0, 400), y: between(0, 400) };
  const corner = pickCorner(Math.random());
  const curlShare = between(...stock.curlShare);
  const curlScale = Math.min(
    1,
    Math.max(
      MIN_CURL_SCALE,
      Math.min(element.offsetWidth, element.offsetHeight) / CURL_REFERENCE_SIZE
    )
  );
  const curlLift = between(...stock.curlLift) * curlScale;
  return { corner, curlLift, curlShare, seed };
};

/** The height of the surface a paper's shadow falls on, read live. */
export const readSheetReceiverHeight = (element: HTMLElement) => {
  const caster =
    element.closest<HTMLElement>(`[${LAMP_SHADOW_ATTRIBUTE}]`) ??
    element.querySelector<HTMLElement>(`:scope > [${LAMP_SHADOW_ATTRIBUTE}]`);
  const base = caster
    ? (Number(caster.getAttribute(LAMP_SHADOW_ATTRIBUTE)) || 0) + 0.8
    : LAMP_LIFT.card + 0.8;
  return getLiveCasterHeight(caster, base);
};
