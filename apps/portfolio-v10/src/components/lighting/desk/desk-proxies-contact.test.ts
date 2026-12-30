import { describe, expect, it } from "vite-plus/test";

import {
  packReceiverProxies,
  queryReceiverProxies,
  RECEIVER_PROXIES_FLOATS,
} from "./desk-proxies";
import { makeProxy, makeRect } from "./desk-proxies-test-helpers";

describe("desk contact shadows", () => {
  const query = (caster: ReturnType<typeof makeProxy>) =>
    queryReceiverProxies(
      document.createElement("div"),
      2.8,
      240,
      360,
      { a: 1, b: 0, c: 0, d: 1 },
      makeRect(0, 0, 240, 360),
      1,
      { x: 900, y: 100 },
      280,
      [caster]
    );

  it("keeps a taller neighbour across a 4px gap regardless of paint order", () => {
    const folder = makeProxy({
      bottomZ: 12,
      cx: 364,
      halfW: 120,
      topZ: 15,
      zIndex: -1,
    });
    const behind = query(folder);

    expect(behind.proxies).toHaveLength(1);
    expect(query({ ...folder, zIndex: 1 })).toEqual(behind);
    expect(query({ ...folder, cx: 359 }).proxies).toHaveLength(0);
    expect(
      query({ ...folder, bottomZ: 2, topZ: 2.8, zIndex: 1 }).proxies
    ).toHaveLength(0);

    const glass = query({ ...folder, glass: true });

    expect(glass.key).not.toBe(behind.key);

    const data = new Float32Array(RECEIVER_PROXIES_FLOATS);
    packReceiverProxies(glass.proxies, data, 0);

    expect(data[11]).toBe(1);
  });

  it("rests a sheet close to its support but preserves its lift during a drag", () => {
    const sheet = makeProxy({ bottomZ: 2, topZ: 2.8, paper: true });
    const [resting] = query(sheet).proxies;

    expect(resting?.bottomZ).toBeCloseTo(3);
    expect(resting?.topZ).toBeCloseTo(3.8);

    const raised = query({ ...sheet, bottomZ: 28, topZ: 28.8 });

    expect(raised.proxies[0]?.bottomZ).toBe(28);
  });
});
