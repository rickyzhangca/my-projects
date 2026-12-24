import { drawGrainTile } from "./paper-fibres";

const post = async () => {
  const tile = await drawGrainTile();
  // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a worker has no origin to name
  self.postMessage(tile);
};

void post();
