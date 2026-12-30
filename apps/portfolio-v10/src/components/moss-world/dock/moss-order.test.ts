import { beforeEach, describe, expect, it } from "vite-plus/test";

import { mossProjects } from "@/scenes/data/moss-projects";

import {
  forgetMossOrder,
  getMossDirection,
  getMossNeighbour,
  getMossOrder,
  moveMossStation,
  readMossOrder,
  stepMossStation,
} from "./moss-order";

const CATALOGUE = mossProjects.map((_, index) => index);

beforeEach(() => {
  window.localStorage.clear();
  forgetMossOrder();
});

describe("the dock's order", () => {
  it("is the catalogue's until an icon is moved", () => {
    expect(getMossOrder()).toEqual(CATALOGUE);
  });

  it("is kept for the next visit", () => {
    moveMossStation(2, 5);
    const moved = getMossOrder();

    expect(moved.slice(0, 6)).toEqual([0, 1, 3, 4, 5, 2]);

    forgetMossOrder();

    expect(getMossOrder()).toEqual(moved);
  });

  it("is what stepping and swiping go by", () => {
    moveMossStation(2, 5);

    expect(stepMossStation(1, 1)).toBe(3);
    expect(getMossNeighbour(5, 1)).toBe(2);
    expect(getMossNeighbour(0, -1)).toBeNull();
    expect(stepMossStation(0, -1)).toBe(CATALOGUE.at(-1));
    expect(getMossDirection(3, 2)).toBe(1);
  });

  it("survives projects that came, went or were never there", () => {
    const ids = mossProjects.map(({ id }) => id);
    const [first, second, ...rest] = ids;

    expect(readMossOrder([second, "gone", first, first])).toHaveLength(
      ids.length
    );
    // A project added since takes its own place among the rest.
    expect(readMossOrder([first, ...rest])).toEqual(CATALOGUE);
    expect(readMossOrder({ not: "a list" })).toEqual(CATALOGUE);
    expect(readMossOrder(null)).toEqual(CATALOGUE);
  });
});
