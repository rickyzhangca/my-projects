import { z } from "zod";

import { connectionPointSchema } from "@/utils/blueprint/types/connection-point";

export const connectionSchema = z.object({
  // 2.x change
  1: connectionPointSchema.optional(),
  // 2.x change
  2: connectionPointSchema.optional(),
});
