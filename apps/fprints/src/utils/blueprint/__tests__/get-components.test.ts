import { describe, expect, it } from "vite-plus/test";

import type { IBlueprintWrapper } from "@/utils";
import { BlueprintUtils } from "@/utils";

const { getComponents } = BlueprintUtils.Analysis;

const blueprint = (names: string[], items?: unknown) =>
  ({
    blueprint: {
      item: "blueprint",
      version: 1,
      entities: names.map((name, i) => ({
        entity_number: i + 1,
        name,
        position: { x: i, y: 0 },
        items,
      })),
    },
  }) as unknown as IBlueprintWrapper;

const book = (...items: IBlueprintWrapper[]) =>
  ({
    blueprint_book: {
      item: "blueprint-book",
      active_index: 0,
      version: 1,
      blueprints: items.map((item, index) => ({ index, ...item })),
    },
  }) as unknown as IBlueprintWrapper;

describe(getComponents, () => {
  it("lists each name once, items first", () => {
    expect(
      getComponents(
        blueprint(["pump", "beacon", "pump"], { "speed-module": 2 })
      )
    ).toEqual(["speed-module", "pump", "beacon"]);
  });

  it("reads the items of 2.0 blueprints", () => {
    const items = [{ id: { name: "quality-module" }, items: {} }];

    expect(getComponents(blueprint(["beacon"], items))).toEqual([
      "quality-module",
      "beacon",
    ]);
  });

  it("goes through nested books", () => {
    expect(
      getComponents(
        book(blueprint(["pump"]), book(blueprint(["beacon", "pump"])))
      )
    ).toEqual(["pump", "beacon"]);
  });

  it("takes more entities than a call takes arguments", () => {
    const names = Array.from({ length: 300_000 }, (_, i) => `name-${i % 3}`);

    expect(getComponents(book(blueprint(names), blueprint(names)))).toEqual([
      "name-0",
      "name-1",
      "name-2",
    ]);
  });
});
