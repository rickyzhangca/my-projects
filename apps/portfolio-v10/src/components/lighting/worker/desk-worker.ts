import type {
  DeskJobInput,
  DeskJobReply,
  DeskJobRequest,
  DeskJobResult,
  DeskJobs,
} from "./desk-jobs";

/** An idle worker is let go; a folder panned into view later starts another. */
const IDLE_MS = 5000;

let starting: Promise<Worker | null> | null = null;
let running = 0;
let idleTimer = 0;

const startWorker = () =>
  new Promise<Worker>((resolve, reject) => {
    const worker = new Worker(new URL("desk.worker.ts", import.meta.url), {
      type: "module",
    });
    worker.addEventListener("message", () => resolve(worker), { once: true });
    worker.addEventListener("error", (event) => {
      // Handled: the page does the work itself.
      event.preventDefault();
      worker.terminate();
      reject(new Error("The desk worker failed"));
    });
  });

/** Starts the worker ahead of its first job, while that job's images load. */
export const warmDeskWorker = () => {
  starting ??= startWorker().catch(() => null);
  return starting;
};

const post = <Name extends keyof DeskJobs>(
  worker: Worker,
  request: DeskJobRequest<Name>,
  transfer: Transferable[]
) =>
  new Promise<DeskJobResult<Name>>((resolve, reject) => {
    const { port1, port2 } = new MessageChannel();
    port1.addEventListener(
      "message",
      ({ data }: MessageEvent<DeskJobReply<Name>>) => {
        port1.close();
        if ("error" in data) {
          reject(new Error(data.error));
        } else {
          resolve(data.result);
        }
      }
    );
    port1.start();
    worker.postMessage(request, [port2, ...transfer]);
  });

const runOnPage = async <Name extends keyof DeskJobs>({
  input,
  name,
}: DeskJobRequest<Name>) => {
  const { deskJobs } = await import("./desk-jobs");
  const job = deskJobs[name] as (
    given: typeof input
  ) => Promise<DeskJobResult<Name>>;
  return await job(input);
};

/**
 * Runs a job in the desk's worker. On the page these held the main thread for
 * 100ms of the first load, just when the GPU reported its pipelines ready.
 */
export const runDeskJob = async <Name extends keyof DeskJobs>(
  name: Name,
  input: DeskJobInput<Name>,
  transfer: Transferable[] = []
): Promise<DeskJobResult<Name>> => {
  running += 1;
  window.clearTimeout(idleTimer);
  try {
    const worker = await warmDeskWorker();
    const request = { input, name };
    return await (worker
      ? post(worker, request, transfer)
      : runOnPage(request));
  } finally {
    running -= 1;
    if (running === 0) {
      idleTimer = window.setTimeout(() => {
        const idle = starting;
        starting = null;
        void idle?.then((worker) => worker?.terminate());
      }, IDLE_MS);
    }
  }
};
