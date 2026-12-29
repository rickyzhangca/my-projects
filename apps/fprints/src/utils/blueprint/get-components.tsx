import type { IBlueprintWrapper } from "@/utils";
import { itemsSchemaV1, itemsSchemaV2 } from "@/utils";
import { getBlueprintType } from "@/utils/blueprint/get-type";

const getItemNames = (items: unknown): string[] => {
  const v1 = itemsSchemaV1.safeParse(items);
  if (v1.success) {
    return Object.keys(v1.data);
  }
  const v2 = itemsSchemaV2.safeParse(items);
  return v2.success ? v2.data.map((item) => item.id.name) : [];
};

// Names go into one set, one by one: a large blueprint has more entities than
// a call can take as arguments, and only a few hundred different names.
const collect = (
  blueprint: IBlueprintWrapper,
  names: Set<string>,
  checkItems: boolean
) => {
  const type = getBlueprintType(blueprint);

  if (type === "blueprint") {
    const { entities = [], tiles = [] } = blueprint.blueprint ?? {};
    if (checkItems) {
      for (const { items } of entities) {
        for (const name of items ? getItemNames(items) : []) {
          names.add(name);
        }
      }
    }
    for (const { name } of [...entities, ...tiles]) {
      if (name) {
        names.add(name);
      }
    }
  }

  if (type === "blueprint_book") {
    for (const { index: _, ...item } of blueprint.blueprint_book?.blueprints ??
      []) {
      collect(item, names, checkItems);
    }
  }

  if (type === "upgrade_planner") {
    for (const { from, to } of blueprint.upgrade_planner?.settings?.mappers ??
      []) {
      for (const name of [from?.name, to?.name]) {
        if (name) {
          names.add(name);
        }
      }
    }
  }

  if (type === "deconstruction_planner") {
    const { entity_filters = [], tile_filters = [] } =
      blueprint.deconstruction_planner?.settings ?? {};
    for (const { name } of [...entity_filters, ...tile_filters]) {
      names.add(name);
    }
  }
};

export const getComponents = (
  blueprint: IBlueprintWrapper,
  checkItems = true
): string[] => {
  const names = new Set<string>();
  collect(blueprint, names, checkItems);
  return [...names];
};
