import { CirclePlusIcon } from "lucide-react";

import type { IBlueprintDetails } from "@/supabase";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui";
import { relativeTime } from "@/utils/relative-time";

export const Created = ({
  created_at,
}: Pick<IBlueprintDetails, "created_at">) => {
  if (!created_at) {
    return null;
  }
  return (
    <Tooltip>
      <TooltipTrigger delay={1000}>
        <div className="text-steel-500 flex items-center gap-1.5">
          <CirclePlusIcon className="size-4 shrink-0" />
          <p className="break-all">Created {relativeTime(created_at)}</p>
        </div>
      </TooltipTrigger>
      <TooltipContent>
        <p>{new Date(created_at).toLocaleString()}</p>
      </TooltipContent>
    </Tooltip>
  );
};
