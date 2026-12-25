// How the dev overlay and legend show each generation method.

export type MethodGroup =
  | "sunburst"
  | "2511-v1"
  | "2511-v2"
  | "procedural"
  | "other";

export interface MethodStyle {
  id: MethodGroup;
  label: string;
  swatch: string;
  fill: string;
  stroke: string;
}

export const METHOD_STYLES: readonly MethodStyle[] = [
  {
    id: "sunburst",
    label: "Sunburst (GPT Image)",
    swatch: "#f59e0b",
    fill: "rgba(245, 158, 11, 0.36)",
    stroke: "rgba(251, 191, 36, 0.65)",
  },
  {
    id: "2511-v1",
    label: "Qwen 2511 · LoRA v1",
    swatch: "#38bdf8",
    fill: "rgba(56, 189, 248, 0.34)",
    stroke: "rgba(125, 211, 252, 0.6)",
  },
  {
    id: "2511-v2",
    label: "Qwen 2511 · LoRA v2",
    swatch: "#10b981",
    fill: "rgba(16, 185, 129, 0.34)",
    stroke: "rgba(52, 211, 153, 0.6)",
  },
  {
    id: "procedural",
    label: "Procedural Water Inpaint",
    swatch: "#a855f7",
    fill: "rgba(168, 85, 247, 0.50)",
    stroke: "rgba(192, 132, 252, 0.8)",
  },
  {
    id: "other",
    label: "Other / Unknown",
    swatch: "#94a3b8",
    fill: "rgba(148, 163, 184, 0.34)",
    stroke: "rgba(203, 213, 225, 0.6)",
  },
];

export const SEAM_STYLE = {
  label: "Seam Infill (2511 v2)",
  swatch: "#f43f5e",
  fill: "rgba(244, 63, 94, 0.8)",
};

export const classifyBatch = (batch: string, source?: string): MethodGroup => {
  if (source === "sunburst" || batch.startsWith("sunzone-")) {
    return "sunburst";
  }
  if (source === "procedural-inpaint" || batch.includes("water-interp")) {
    return "procedural";
  }
  if (batch.includes("next-v1")) {
    return "2511-v1";
  }
  if (batch.includes("next-v2")) {
    return "2511-v2";
  }
  if (source === "2511") {
    return "2511-v2";
  }
  return "other";
};
