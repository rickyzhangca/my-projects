import { describe, expect, it } from "vite-plus/test";

import {
  followDeskProxiesCamera,
  getDeskProxies,
  MAX_RECEIVER_PROXIES,
  PROXY_FLOATS,
  packReceiverProxies,
  parseCausticColor,
  queryReceiverProxies,
  RECEIVER_PROXIES_FLOATS,
  setDeskProxies,
} from "./desk-proxies";
import { makeProxy, makeRect } from "./desk-proxies-test-helpers";

describe("desk-proxies", () => {
  it("refreshes reflected colour without leaving a tint in a reused folder slot", () => {
    const receiver = document.createElement("div");
    const query = (blue?: number, glass = false) => {
      const tint = { causticB: blue, causticG: 0.25, causticR: 0.5 };
      return queryReceiverProxies(
        receiver,
        2,
        240,
        360,
        { a: 1, b: 0, c: 0, d: 1 },
        makeRect(0, 0, 240, 360),
        1,
        { x: 100, y: 100 },
        280,
        [makeProxy({ ...tint, glass, shape: "folder" })]
      );
    };
    const tinted = query(0.75);

    expect(tinted.key).not.toBe(query(0.5).key);
    expect(query(0.75, true).proxies[0]?.bounce).toBeUndefined();

    const data = new Float32Array(RECEIVER_PROXIES_FLOATS);
    const offset = MAX_RECEIVER_PROXIES * PROXY_FLOATS;
    packReceiverProxies(tinted.proxies, data, 0);

    expect([...data.subarray(offset, offset + 3)]).toEqual([0.5, 0.25, 0.75]);

    packReceiverProxies(query().proxies, data, 0);

    expect([...data.subarray(offset, offset + 3)]).toEqual([0, 0, 0]);
  });

  it("parses hex strings and RGB tuples for backlit caustic tints", () => {
    const emerald = parseCausticColor("#10b981");

    expect(emerald?.[0]).toBeCloseTo(16 / 255, 4);
    expect(emerald?.[1]).toBeCloseTo(185 / 255, 4);
    expect(emerald?.[2]).toBeCloseTo(129 / 255, 4);

    const shortHex = parseCausticColor("#f80");

    expect(shortHex?.[0]).toBeCloseTo(1, 4);
    expect(shortHex?.[1]).toBeCloseTo(136 / 255, 4);
    expect(shortHex?.[2]).toBeCloseTo(0, 4);

    expect(parseCausticColor([1.5, -0.2, 0.5])).toEqual([1, 0, 0.5]);
    expect(parseCausticColor("not-a-color")).toBeNull();
    expect(parseCausticColor(null)).toBeNull();
  });

  it("carries held proxies with the camera when it pans or zooms", () => {
    const proxy = makeProxy({ cx: 150, cy: 150 });
    setDeskProxies([proxy], { left: 100, scale: 1, top: 50 });

    expect(getDeskProxies()[0]).toBe(proxy);

    // Panned 40px right and 200px up: the shadow moves with the card.
    followDeskProxiesCamera({ left: 140, scale: 1, top: -150 });

    expect(getDeskProxies()[0]).toMatchObject({ cx: 190, cy: -50, halfW: 80 });

    // Zoomed 2x about the camera origin: sizes and heights scale too.
    followDeskProxiesCamera({ left: 100, scale: 2, top: 50 });

    expect(getDeskProxies()[0]).toMatchObject({
      bottomZ: 56,
      cx: 200,
      cy: 250,
      halfH: 120,
      halfW: 160,
      radius: 24,
      topZ: 60,
    });

    // A fresh measurement replaces the followed copy.
    setDeskProxies([proxy], { left: 0, scale: 1, top: 0 });

    expect(getDeskProxies()[0]).toBe(proxy);

    setDeskProxies([]);
  });
});
