import { z } from "zod";

import { infinityFilterSchema } from "@/utils/blueprint/types/infinity-filter";

export const infinitySettingsSchema = z.object({
  remove_unfiltered_items: z.boolean().optional(),
  filters: z.array(infinityFilterSchema).optional(),
});
