/** What waits for the frame's draws to have been submitted. */
const submitted = new Set<() => void>();

let frameEncoders: Map<GPUDevice, GPUCommandEncoder> | null = null;

/**
 * Returns the active frame's shared command encoder for `device`, creating one
 * on first use, or null when called outside `withGpuFrame`.
 */
export const getFrameEncoder = (
  device: GPUDevice
): GPUCommandEncoder | null => {
  if (!frameEncoders) {
    return null;
  }
  let encoder = frameEncoders.get(device);
  if (!encoder) {
    encoder = device.createCommandEncoder();
    frameEncoders.set(device, encoder);
  }
  return encoder;
};

/** Runs `fn` once what has been drawn is on its canvas, and can be read. */
export const afterGpuFrame = (fn: () => void) => {
  if (frameEncoders) {
    submitted.add(fn);
  } else {
    fn();
  }
};

/**
 * Batches every WebGPU draw inside `fn` into one command encoder and one
 * `queue.submit()` per device. Nested calls join the outer batch.
 */
export const withGpuFrame = <T>(fn: () => T): T => {
  if (frameEncoders) {
    return fn();
  }
  const encoders = new Map<GPUDevice, GPUCommandEncoder>();
  frameEncoders = encoders;
  try {
    return fn();
  } finally {
    frameEncoders = null;
    for (const [device, encoder] of encoders) {
      device.queue.submit([encoder.finish()]);
    }
    for (const run of submitted) {
      run();
    }
    submitted.clear();
  }
};
