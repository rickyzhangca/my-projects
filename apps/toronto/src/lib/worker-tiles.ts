// What a layer drawn by a worker shares between its main-thread side (worker-layer.ts) and its worker (the street
// map's: basemap-worker.ts). Its data is already projected into map pixels by the script that makes it.

export type Box = [number, number, number, number];

export const TILE = 512;

/** A tile's area in map px. */
export const tileBox = (
  levels: number,
  level: number,
  x: number,
  y: number
): Box => {
  const size = TILE * 2 ** (levels - level);
  return [x * size, y * size, (x + 1) * size, (y + 1) * size];
};

/** Messages to the worker. `layer` says which of its kinds a worker draws, if it draws more than one. */
export type ToWorker =
  | {
      type: "init";
      base: string;
      levels: number;
      mpp: number;
      dpr: number;
      layer: string;
    }
  | { type: "tile"; id: number; level: number; x: number; y: number }
  | { type: "cancel"; id: number };

/** Messages from the worker. */
export type FromWorker =
  | { type: "ready"; extent: Box }
  | { type: "failed"; message: string }
  | { type: "tile"; id: number; bitmap: ImageBitmap };

export type Init = Extract<ToWorker, { type: "init" }>;

/** What a worker draws with: its data's extent once loaded, and a tile drawer (the canvas comes cleared). */
export interface Drawer {
  extent: Promise<Box>;
  /** False if there was nothing to draw (the tile goes out as one clear pixel). */
  draw: (
    ctx: OffscreenCanvasRenderingContext2D,
    level: number,
    x: number,
    y: number
  ) => Promise<boolean | undefined>;
}

const post = (m: FromWorker, transfer: Transferable[] = []) => {
  // (Typed as a window's; in a worker the same call posts to the main thread.)
  // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a worker's postMessage has no targetOrigin
  self.postMessage(m, { transfer });
};

/** Tells the main thread the data's extent, or that it couldn't be loaded. */
const report = async (loading: Promise<Box>) => {
  try {
    post({ type: "ready", extent: await loading });
  } catch (error) {
    post({ type: "failed", message: String(error) });
  }
};

/**
 * Runs in the worker: once initialised (`setup`), draws tiles one at a time, in the order asked, skipping cancelled
 * ones. If the data can't be loaded the layer stays empty and the main thread is told.
 */
export const serveTiles = (setup: (init: Init) => Drawer) => {
  let drawer: Drawer;
  let queue: Extract<ToWorker, { type: "tile" }>[] = [];
  let busy = false;
  // Drawn on the CPU, in this thread: path filling on the GPU would compete with the map's own drawing there.
  const canvas = new OffscreenCanvas(TILE, TILE);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    throw new Error("No 2D context to draw tiles on");
  }
  // A tile with nothing in it: one clear pixel (the drawer stretches it over the tile).
  const empty = new OffscreenCanvas(1, 1);
  empty.getContext("2d");
  // Lets messages (cancellations) in between tiles; a timer would wait 4 ms each time once nested.
  const channel = new MessageChannel();
  channel.port1.start();
  const yieldToMessages = async () => {
    // oxlint-disable-next-line promise/avoid-new -- waiting on a message event
    await new Promise<void>((resolve) => {
      channel.port1.addEventListener(
        "message",
        () => {
          resolve();
        },
        { once: true }
      );
      // oxlint-disable-next-line unicorn/require-post-message-target-origin -- MessagePort.postMessage has no targetOrigin
      channel.port2.postMessage(null);
    });
  };

  const work = async () => {
    if (busy) {
      return;
    }
    busy = true;
    for (let next = queue.shift(); next; next = queue.shift()) {
      const { id, level, x, y } = next;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, TILE, TILE);
      // (A tile that fails to draw goes out blank rather than leaving the viewer waiting for it.)
      // oxlint-disable-next-line eslint/no-await-in-loop -- tiles are drawn one at a time
      const drew = await drawer.draw(ctx, level, x, y).catch(() => false);
      const bitmap = (drew === false ? empty : canvas).transferToImageBitmap();
      post({ type: "tile", id, bitmap }, [bitmap]);
      // oxlint-disable-next-line eslint/no-await-in-loop -- cancellations get in before the next tile
      await yieldToMessages();
    }
    busy = false;
  };

  self.addEventListener("message", (e: MessageEvent<ToWorker>) => {
    const m = e.data;
    if (m.type === "init") {
      drawer = setup(m);
      void report(drawer.extent);
    } else if (m.type === "tile") {
      queue.push(m);
      void work();
    } else {
      queue = queue.filter((t) => t.id !== m.id);
    }
  });
};

const RETRY_MS = [1000, 3000, 9000];

/** Fetches, retrying failures (flaky mobile networks) a few times. */
export const load = async (
  url: string,
  init?: RequestInit
): Promise<Response> => {
  for (const wait of [...RETRY_MS, -1]) {
    try {
      // oxlint-disable-next-line eslint/no-await-in-loop -- retries happen one after another
      const r = await fetch(url, init);
      if (r.ok) {
        return r;
      }
      throw new Error(`${r.status} ${url}`);
    } catch (error) {
      if (wait < 0 || init?.signal?.aborted === true) {
        throw error;
      }
      // oxlint-disable-next-line eslint/no-await-in-loop, promise/avoid-new -- waiting on a timer between retries
      await new Promise((resolve) => {
        setTimeout(resolve, wait);
      });
    }
  }
  throw new Error("unreachable");
};
