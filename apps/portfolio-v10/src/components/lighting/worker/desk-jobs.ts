import { createBagSimulation } from "@/lib/swag/swag-bag-simulation";

import { createLaminateLevels } from "../desk/desk-laminate-map";
import { drawProjectCardLayer } from "../folder/folder-renderer-print";
import { type GraphPaper, drawGraphPaper } from "../plane/plane-renderer-paper";

const drawLayer = (
  width: number,
  height: number,
  draw: (context: OffscreenCanvasRenderingContext2D) => void
) => {
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("No 2D context for a desk job");
  }
  draw(context);
  return createImageBitmap(canvas, {
    colorSpaceConversion: "none",
    premultiplyAlpha: "premultiply",
  });
};

/**
 * What the first view has to compute rather than load. Run by the worker, or
 * by the page where there is none, so a job takes and returns plain data.
 */
export const deskJobs = {
  /** The swag bag's film, settled over its pile. */
  film: ({ aspects, open }: { aspects: readonly number[]; open: boolean }) =>
    Promise.resolve(createBagSimulation(aspects, { open }).film),
  /** The desk's laminate, a level per mip. */
  laminate: (_: null) => Promise.resolve(createLaminateLevels()),
  /** One side of the paper plane's sheet, without its ink. */
  paper: (paper: GraphPaper) =>
    drawLayer(
      paper.width * paper.scale,
      paper.height * paper.scale,
      (context) => drawGraphPaper(context, paper)
    ),
  /** A project's print, as its folder's sleeve shows it. */
  print: ({ image, size }: { image: ImageBitmap | null; size: number }) =>
    drawLayer(size, size, (context) => {
      drawProjectCardLayer(context, image, size);
      image?.close();
    }),
};

/** What a result can hand over to the page rather than have copied. */
export const listTransfers = (
  result: DeskJobResult<keyof DeskJobs>
): Transferable[] => {
  if (Array.isArray(result)) {
    return result.map(({ data }) => data.buffer);
  }
  return [result instanceof Float32Array ? result.buffer : result];
};

export type DeskJobs = typeof deskJobs;
export type DeskJobInput<Name extends keyof DeskJobs> = Parameters<
  DeskJobs[Name]
>[0];
export type DeskJobResult<Name extends keyof DeskJobs> = Awaited<
  ReturnType<DeskJobs[Name]>
>;
/** What the worker posts back on a job's own port. */
export type DeskJobReply<Name extends keyof DeskJobs> =
  | { result: DeskJobResult<Name> }
  | { error: string };
export interface DeskJobRequest<Name extends keyof DeskJobs> {
  input: DeskJobInput<Name>;
  name: Name;
}
