import { z } from "zod";

import { positionSchema } from "@/utils/blueprint/types/position";

export const tileSchema = z.object({
  name: z.string(),
  position: positionSchema,
});
