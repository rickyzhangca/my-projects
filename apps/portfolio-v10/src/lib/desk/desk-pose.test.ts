import { describe, expect, it } from "vite-plus/test";

import {
  getDeskPose,
  layDeskItem,
  liftDeskItem,
  poseDeskItem,
} from "./desk-pose";

const ASIDE = { origin: "4px 5px", transform: "translate(0px, 90px)" };

const create = () => {
  const root = document.createElement("div");
  root.style.transformOrigin = "1px 2px";
  return root;
};

describe("where a desk item is put", () => {
  it("gives an item its own style back", () => {
    const root = create();
    poseDeskItem(root, ASIDE);

    expect(root.style.transform).toBe(ASIDE.transform);

    poseDeskItem(root, null);

    expect(root.style.transform).toBe("");
    expect(root.style.transformOrigin).toBe("1px 2px");
    expect(getDeskPose(root)).toBeNull();
  });

  it("leaves a lifted item to who lifted it", () => {
    const root = create();
    liftDeskItem(root);
    root.style.transform = "scale(2)";
    poseDeskItem(root, ASIDE);

    expect(root.style.transform).toBe("scale(2)");
    expect(getDeskPose(root)).toEqual(ASIDE);

    layDeskItem(root);

    expect(root.style.transform).toBe(ASIDE.transform);

    poseDeskItem(root, null);

    expect(root.style.transformOrigin).toBe("1px 2px");
  });
});
