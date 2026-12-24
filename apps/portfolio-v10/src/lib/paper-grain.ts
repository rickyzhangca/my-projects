import { drawGrainTile } from "./paper-fibres";

/** The property papers read the grain from, unset until it is drawn. */
const PAPER_GRAIN_PROPERTY = "--paper-grain";

const drawInWorker = () =>
  new Promise<Blob>((resolve, reject) => {
    const worker = new Worker(
      new URL("paper-grain.worker.ts", import.meta.url),
      { type: "module" }
    );
    worker.addEventListener("message", (event: MessageEvent<Blob>) => {
      resolve(event.data);
      worker.terminate();
    });
    worker.addEventListener("error", (event) => {
      // Handled: the page draws the grain itself.
      event.preventDefault();
      reject(new Error("The paper grain worker failed"));
      worker.terminate();
    });
  });

let started = false;

/**
 * Draws the grain every sheet on the desk shares, once, and hands it to CSS.
 * It lies under the ink at the screen's own resolution: the lamp's shading is
 * drawn at one pixel per CSS px, where a fibre is too thin to appear. Its
 * thousands of strokes held the first load up for 40ms, so a worker draws
 * them, or the page where a worker cannot.
 */
export const loadPaperGrain = () => {
  if (started) {
    return;
  }
  started = true;
  void drawInWorker()
    .catch(drawGrainTile)
    .then((tile) => {
      document.documentElement.style.setProperty(
        PAPER_GRAIN_PROPERTY,
        `url(${URL.createObjectURL(tile)})`
      );
    })
    // Without the grain a sheet is only smoother.
    .catch((error: unknown) => console.warn("No paper grain", error));
};
