import { z } from "zod";

import { signalIdSchema } from "@/utils/blueprint/types/signal-id";

export const speakerAlertParameterSchema = z.object({
  show_alert: z.boolean(),
  show_on_map: z.boolean(),
  icon_signal_id: signalIdSchema.optional(),
  alert_message: z.string(),
});
