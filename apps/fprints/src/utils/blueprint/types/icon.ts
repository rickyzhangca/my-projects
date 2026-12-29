import { z } from "zod";

import { signalIdSchema } from "@/utils/blueprint/types/signal-id";

export const iconSchema = z.object({
  signal: signalIdSchema,
  index: z.number().int().positive(),
});
