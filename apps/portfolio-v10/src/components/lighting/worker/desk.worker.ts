import {
  type DeskJobReply,
  type DeskJobRequest,
  type DeskJobs,
  deskJobs,
} from "./desk-jobs";

const run = async <Name extends keyof DeskJobs>(
  { input, name }: DeskJobRequest<Name>,
  port: MessagePort
) => {
  const job = deskJobs[name] as (
    given: typeof input
  ) => Promise<ImageBitmap | Float32Array<ArrayBuffer>>;
  try {
    const result = await job(input);
    port.postMessage({ result }, [
      result instanceof Float32Array ? result.buffer : result,
    ]);
  } catch (error) {
    const reply: DeskJobReply<Name> = { error: String(error) };
    port.postMessage(reply);
  }
};

self.addEventListener(
  "message",
  ({ data, ports }: MessageEvent<DeskJobRequest<keyof DeskJobs>>) => {
    const [port] = ports;
    if (port) {
      void run(data, port);
    }
  }
);

// Tells the page it is up: what is sent to a worker that never starts is lost.
// oxlint-disable-next-line unicorn/require-post-message-target-origin -- a worker has no origin to name
self.postMessage("ready");
