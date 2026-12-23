import type { ItemOutline } from "./desk-item-outline";

/** What an item's sides are made of (items.glsl). */
export const STOCK_LOOK = { bag: 3, binder: 1, paper: 2, solid: 0 } as const;

export interface ItemStock {
  color: readonly [number, number, number];
  /** Without sides it is a sheet in the air. */
  hasSides: boolean;
  look: (typeof STOCK_LOOK)[keyof typeof STOCK_LOOK];
  /** px at the desk's own scale, where a folder 230 mm wide is 240. */
  thickness: number;
}

const PAPER = [0.93, 0.92, 0.89] as const;

const BY_ID: Record<string, ItemStock> = {
  // Folded, it stands on its keel.
  "fun-projects-stack": {
    color: PAPER,
    hasSides: false,
    look: STOCK_LOOK.paper,
    thickness: 16,
  },
  "id1-item": {
    color: [0.8, 0.81, 0.83],
    hasSides: true,
    look: STOCK_LOOK.solid,
    thickness: 14,
  },
  "profilepic-item": {
    color: [0.94, 0.94, 0.95],
    hasSides: true,
    look: STOCK_LOOK.solid,
    thickness: 9,
  },
  "streetmap-item": {
    color: PAPER,
    hasSides: true,
    look: STOCK_LOOK.paper,
    thickness: 11,
  },
  "swag-stack": {
    color: [0.6, 0.61, 0.63],
    hasSides: true,
    look: STOCK_LOOK.bag,
    thickness: 13,
  },
};

const SHEET: ItemStock = {
  color: PAPER,
  hasSides: true,
  look: STOCK_LOOK.paper,
  thickness: 1.5,
};
const FOLDER: ItemStock = {
  color: [0.5, 0.5, 0.5],
  hasSides: true,
  look: STOCK_LOOK.binder,
  thickness: 10,
};

export const getItemStock = (
  { causticB, causticG, causticR, shape }: ItemOutline,
  id: string | undefined
): ItemStock => {
  const stock = id && BY_ID[id];
  if (stock) {
    return stock;
  }
  if (shape !== "folder") {
    return SHEET;
  }
  // A folder's cover tints the light it lets through.
  return causticR === undefined
    ? FOLDER
    : {
        ...FOLDER,
        color: [causticR, causticG ?? causticR, causticB ?? causticR],
      };
};
