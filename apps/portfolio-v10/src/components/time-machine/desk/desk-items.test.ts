import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

import type { DeskProxy } from "@/components/lighting/desk/desk-proxies";
import { getLens, type Lens } from "@/lib/time-machine/time-machine-projection";

import {
  getLiftedPlace,
  getRaisedItems,
  getRiseShare,
  lowerDeskItems,
  raiseDeskItems,
  readDeskItems,
} from "./desk-items";

const { getDeskProxies } = vi.hoisted(() => ({
  getDeskProxies: vi.fn<() => Partial<DeskProxy>[]>(() => []),
}));

vi.mock("@/components/lighting/desk/desk-proxies", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getDeskProxies,
}));

const VIEWPORT = { height: 900, width: 1440 };
const lensAt = (pitch: number, yaw = 0) =>
  getLens(VIEWPORT, { pitch, scale: 1, x: 720, y: 450, yaw });

/** Where a point of the world is seen, px. */
const see = (
  { down, eye, focal, forward, right }: Lens,
  point: readonly number[]
) => {
  const along = (axis: readonly number[]) =>
    axis.reduce((sum, value, i) => sum + value * (point[i] - eye[i]), 0);
  const depth = along(forward);
  return [(along(right) / depth) * focal, (along(down) / depth) * focal];
};

const addItem = (id: string, proxy: Partial<DeskProxy>) => {
  const root = document.createElement("div");
  root.className = "canvas-entrance-item";
  root.dataset.canvasItemId = id;
  root.style.transformOrigin = "5px 6px";
  document.body.append(root);
  return {
    root,
    proxy: {
      cosA: 1,
      cx: 0,
      cy: 0,
      halfH: 100,
      halfW: 80,
      itemRoot: root,
      radius: 4,
      shape: "folder",
      sinA: 0,
      zIndex: 0,
      ...proxy,
    } satisfies Partial<DeskProxy>,
  };
};

describe("the desk's items standing up", () => {
  beforeEach(() => {
    lowerDeskItems();
    document.body.replaceChildren();
    getDeskProxies.mockReturnValue([]);
  });

  it("lies flat straight down and as the charge leans in, and rises after", () => {
    expect(getRiseShare(lensAt(0).forward)).toBe(0);
    // As far as the charge leans it (desk-lean.ts).
    expect(getRiseShare(lensAt(-0.085).forward)).toBe(0);
    expect(getRiseShare(lensAt(-0.8).forward)).toBe(1);
  });

  it("puts a top where a sheet at that height is seen", () => {
    const lens = lensAt(-0.7, 0.2);
    const rootAt = { x: 300, y: 200 };
    const scale = 0.8;
    const height = 14;
    const { grow, x, y } = getLiftedPlace({ rootAt, scale }, height, lens.eye);
    const local = [130, 75];
    const flat = [
      rootAt.x + scale * (x + grow * local[0]),
      rootAt.y + scale * (y + grow * local[1]),
      0,
    ];
    const real = [
      rootAt.x + scale * local[0],
      rootAt.y + scale * local[1],
      height,
    ];
    const [seen, wanted] = [see(lens, flat), see(lens, real)];

    expect(seen[0]).toBeCloseTo(wanted[0], 6);
    expect(seen[1]).toBeCloseTo(wanted[1], 6);
  });

  it("stacks what overlaps and leaves the car out", () => {
    getDeskProxies.mockReturnValue([
      addItem("over", { cx: 50, zIndex: 2 }).proxy,
      addItem("under", { zIndex: 1 }).proxy,
      addItem("apart", { cx: 900 }).proxy,
      addItem("timecar-item", { shape: "car" }).proxy,
    ]);
    readDeskItems(document.body);
    const byId = new Map(
      getRaisedItems().items.map((item) => [
        item.root.dataset.canvasItemId,
        item,
      ])
    );

    expect(new Set(byId.keys())).toEqual(new Set(["apart", "over", "under"]));
    expect(byId.get("apart")?.base).toBe(0);
    expect(byId.get("over")?.base).toBe(byId.get("under")?.top);
  });

  it("measures the page where no lamp has", () => {
    const { root } = addItem("writing-stack", {});
    root.innerHTML = '<div data-lamp-caustic="#ff8000"></div>';
    vi.spyOn(root.children[0], "getBoundingClientRect").mockReturnValue(
      new DOMRect(10, 20, 240, 340)
    );
    readDeskItems(document.body);
    const [{ color, outline, thickness }] = getRaisedItems().items;

    expect(outline).toMatchObject({ cx: 130, cy: 190, halfH: 170, halfW: 120 });
    expect(color[0]).toBe(1);
    expect(thickness).toBeGreaterThan(5);
  });

  it("gives every item its own style back", () => {
    const { proxy, root } = addItem("under", { cx: 400, cy: 300 });
    getDeskProxies.mockReturnValue([proxy]);
    readDeskItems(document.body);
    raiseDeskItems(lensAt(-0.7));

    expect(root.style.transform).toContain("scale(1.0");
    expect(getRaisedItems().share).toBeGreaterThan(0);

    raiseDeskItems(lensAt(0));

    expect(root.style.transform).toBe("");
    expect(root.style.transformOrigin).toBe("5px 6px");
    expect(getRaisedItems().share).toBe(0);
  });
});
