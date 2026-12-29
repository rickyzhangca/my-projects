import { z } from "zod";

import { scheduleRecordSchema } from "@/utils/blueprint/types/schedule-record";

export const scheduleSchema = z.object({
  locomotives: z.array(z.number().int()),
  // 2.x change
  schedule: z.object({
    records: z.array(scheduleRecordSchema),
  }),
});
