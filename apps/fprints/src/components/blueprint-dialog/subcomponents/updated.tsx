import { PenIcon } from "lucide-react";

import type { IBlueprintDetails } from "@/supabase";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui";
import { relativeTime } from "@/utils/relative-time";

export const Updated = ({
  updated_at,
}: Pick<IBlueprintDetails, "updated_at">) => {
  if (!updated_at) {
    return null;
  }
  return (
    <Tooltip>
      <TooltipTrigger delay={1000}>
        <div className="text-steel-500 flex items-center gap-1.5">
          <PenIcon className="size-4 shrink-0" />
          <p className="break-all">Updated {relativeTime(updated_at)}</p>
        </div>
      </TooltipTrigger>
      <TooltipContent>
        <p>{new Date(updated_at).toLocaleString()}</p>
      </TooltipContent>
    </Tooltip>
  );
};
