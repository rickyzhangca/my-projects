import { describe, expect, it } from "vite-plus/test";

import { group, parse, pick, toCode } from "@/lab/controls";

const values = {
  tint: 0.5,
  "lens.stretch": 1,
  "lens.bezel.depth": 0.4,
  "lens.bezel.on": true,
};

describe("controls", () => {
  it("picks the props at a path that are set, and only those", () => {
    expect(pick(values, "")).toStrictEqual({ tint: 0.5 });
    expect(pick(values, "lens")).toStrictEqual({ stretch: 1 });
    expect(pick(values, "lens.bezel")).toStrictEqual({ depth: 0.4, on: true });
    expect(pick(values, "optics")).toStrictEqual({});
  });

  it("writes them as nested props", () => {
    expect(toCode(values)).toBe(
      `{
  tint: 0.5,
  lens: {
    stretch: 1,
    bezel: {
      depth: 0.4,
      on: true
    }
  }
}`
    );
  });

  it("reads a value from the address as its control has it", () => {
    const { controls } = group<{ size: number }>("Box", "box", {
      size: { kind: "number", min: 0, max: 9, step: 1, usual: 3 },
    });

    expect(controls.map(({ path }) => path)).toStrictEqual(["box.size"]);
    expect(controls.map(({ field }) => parse(field, "7"))).toStrictEqual([7]);
    expect(controls.map(({ field }) => parse(field, "wide"))).toStrictEqual([
      undefined,
    ]);
  });
});
