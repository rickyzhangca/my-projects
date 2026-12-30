import { describe, expect, it } from "vite-plus/test";

import { FPSR_ASSET_VERSION } from "@/components/fpsr-viewer/cdn-version";
import sprites from "@/data/sprites.json";

import { getSprite } from "./sprites";

describe(getSprite, () => {
  it("is listed from the asset version the app uses", () => {
    expect(sprites.version).toBe(FPSR_ASSET_VERSION);
  });

  it.each(["signal-any-quality", "crude-oil", "rare", "scrap-recycling"])(
    "has %s, inside its sheet",
    (name) => {
      const sprite = getSprite(name);

      expect(sprite).not.toBeNull();

      const { sheet, crop, icon } = sprite!;

      expect(crop.x + crop.width).toBeLessThanOrEqual(sheet.width);
      expect(crop.y + crop.height).toBeLessThanOrEqual(sheet.height);
      expect(icon.x + crop.width).toBeLessThanOrEqual(icon.width);
      expect(icon.y + crop.height).toBeLessThanOrEqual(icon.height);
    }
  );

  it("has nothing for a mod's icon or an object's own property", () => {
    expect(getSprite("se-space-pipe")).toBeNull();
    expect(getSprite("constructor")).toBeNull();
  });
});
