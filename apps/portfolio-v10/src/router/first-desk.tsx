import type { CSSProperties } from "react";

import { FIRST_POOL_STOPS } from "@/lib/desk/first-desk";

const POOL_STYLE = {
  "--first-pool": FIRST_POOL_STOPS.join(", "),
} as CSSProperties;

/**
 * The opening by day, all of it in the prerendered page: the lamp comes up
 * over the empty desk, and the items land on it once they are ready. Shown
 * only where the lamp will come on (`LAMP_START_ATTRIBUTE`); first-desk.css
 * lights and moves it.
 */
export const FirstDesk = () => (
  <div aria-hidden="true" className="first-desk">
    <div className="first-desk-pool" style={POOL_STYLE} />
    <div className="first-desk-dusk" />
  </div>
);
