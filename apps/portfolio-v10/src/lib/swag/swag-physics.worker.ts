import {
  relaxSwagLayout,
  type SwagPhysicsOffset,
  type SwagRelaxParams,
} from "@/lib/swag/swag-physics";

type SwagPhysicsWorkerRequest = SwagRelaxParams;

export interface SwagPhysicsWorkerResponse {
  offsets: SwagPhysicsOffset[];
}

interface WorkerGlobal {
  onmessage: ((event: MessageEvent<SwagPhysicsWorkerRequest>) => void) | null;
  postMessage: (message: SwagPhysicsWorkerResponse) => void;
}

const workerScope = globalThis as unknown as WorkerGlobal;

workerScope.onmessage = (event: MessageEvent<SwagPhysicsWorkerRequest>) => {
  const offsets = relaxSwagLayout(event.data);
  // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a worker has no origin to name
  workerScope.postMessage({ offsets });
};
