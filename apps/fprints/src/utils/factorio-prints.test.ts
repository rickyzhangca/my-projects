import { describe, expect, test } from "vite-plus/test";

import { getFactorioPrintsId, parseFactorioPrints } from "./factorio-prints";

const blueprint = { blueprintString: "0abc", title: "Starter base" };

describe("parseFactorioPrints", () => {
  test("uses the image id when there is no imageUrl", () => {
    expect(
      parseFactorioPrints({
        ...blueprint,
        descriptionMarkdown: "Early game",
        image: { id: "Ks2Nkw6", type: "image/png" },
      })
    ).toStrictEqual({
      blueprintString: "0abc",
      description: "Early game",
      imageUrl: "https://i.imgur.com/Ks2Nkw6.webp",
      title: "Starter base",
    });
  });

  test("prefers imageUrl", () => {
    const { imageUrl } = parseFactorioPrints({
      ...blueprint,
      image: { id: "other" },
      imageUrl: "https://imgur.com/abc123",
    });

    expect(imageUrl).toBe("https://i.imgur.com/abc123.webp");
  });

  test("accepts a blueprint without image or description", () => {
    const parsed = parseFactorioPrints(blueprint);

    expect(parsed.imageUrl).toBeUndefined();
    expect(parsed.description).toBe("");
  });

  test("rejects data without a blueprint string", () => {
    expect(() => parseFactorioPrints({ title: "Empty" })).toThrow(
      /expected string/u
    );
  });
});

describe("getFactorioPrintsId", () => {
  test.each(["", "/", "?a=b"])("ignores a trailing '%s'", (suffix) => {
    const url = `https://factorioprints.com/view/-OU4xpv${suffix}`;

    expect(getFactorioPrintsId(url)).toBe("-OU4xpv");
  });
});
