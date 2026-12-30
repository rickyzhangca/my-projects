import { afterEach, expect, it, vi } from "vite-plus/test";

import { createBagSimulation } from "@/lib/swag/swag-bag-simulation";

import type { BagTile } from "./bag-preview";
import { prepareBag } from "./swag-bag-controller-prepare";

vi.mock("./swag-bag-renderer", () => ({
  createSwagBagRenderer: () => Promise.resolve({}),
}));
vi.mock("./swag-bag-controller-config", async (load) => ({
  ...(await load<object>()),
  loadImage: () => Promise.resolve(new Image()),
}));
vi.mock("@/components/lighting/worker/desk-worker", () => ({
  runDeskJob: () => Promise.reject(new Error("No worker")),
}));
vi.mock("@/lib/swag/swag-bag-simulation", async (load) => {
  const bag = await load<{ createBagSimulation: typeof createBagSimulation }>();
  return {
    ...bag,
    createBagSimulation: vi.fn<typeof createBagSimulation>(
      bag.createBagSimulation
    ),
  };
});

const TILES = [{ aspect: 1 }] as BagTile[];

afterEach(() => {
  vi.clearAllMocks();
});

const prepare = (isOpen: () => boolean) =>
  prepareBag(
    document.createElement("canvas"),
    TILES,
    { title: "Swag" },
    isOpen
  );

it("opens a bag that was opened while its simulation settled", async () => {
  const { simulation } = await prepare(
    () => vi.mocked(createBagSimulation).mock.calls.length > 0
  );

  expect(createBagSimulation).toHaveBeenCalledWith([1], { open: false });
  expect(simulation.stickers).not.toHaveLength(0);
  expect(simulation.stickers.map((sticker) => sticker.phase)).not.toContain(
    "in"
  );
});

it("leaves a bag that stayed shut as it settled", async () => {
  const { simulation } = await prepare(() => false);

  expect(simulation.stickers.map((sticker) => sticker.phase)).not.toContain(
    "out"
  );
});
