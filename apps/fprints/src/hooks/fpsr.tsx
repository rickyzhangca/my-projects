import { useMutation } from "@tanstack/react-query";

import { renderFpsrThumbnailFile } from "@/lib/fpsr";
import type { FpsrRenderOptions } from "@/lib/fpsr";

type RenderFpsrInput = Omit<FpsrRenderOptions, "maxOutputSize"> & {
  maxOutputSize?: FpsrRenderOptions["maxOutputSize"];
};

export function useRenderFpsr() {
  return useMutation({
    mutationFn: async (input: RenderFpsrInput) =>
      renderFpsrThumbnailFile(input),
    onError: (error) => {
      console.error("FPSR render error:", error);
    },
  });
}
