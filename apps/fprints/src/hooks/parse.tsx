import { useMutation } from "@tanstack/react-query";

import { BlueprintUtils, blueprintWrapperSchema } from "@/utils";

export const useParseBlueprintString = () =>
  useMutation({
    mutationFn: async (blueprintString: string) => {
      try {
        const parsed =
          BlueprintUtils.Conversion.decodeBase64String(blueprintString);
        const result = blueprintWrapperSchema.safeParse(parsed);

        if (!result.success) {
          throw new Error(
            "Blueprint validation failed: " + result.error.message
          );
        }

        return result.data;
      } catch (err) {
        throw new Error("Failed to parse blueprint string: " + err);
      }
    },
  });
