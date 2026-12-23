let isWhole = false;

/** Whether every surface in view is being drawn now, changed or not. */
export const isDrawingWhole = () => isWhole;

/** Runs `relight` with every surface it reaches drawn, at once. */
export const withWholeDraw = (relight: () => void) => {
  isWhole = true;
  try {
    relight();
  } finally {
    isWhole = false;
  }
};
