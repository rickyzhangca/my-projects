import { warmFirstMossStill } from "./moss-world-still";
import { warmMossRenderer } from "./renderer/moss-renderer";

/**
 * Prepares the renderer and just the still the paper plane opens on.
 */
export const warmMossWorld = (): void => {
  warmMossRenderer();
  warmFirstMossStill();
};
