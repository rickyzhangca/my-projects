import type { IComment } from "@/supabase";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui";
import { relativeTime } from "@/utils/relative-time";

export const Timestamp = ({ created_at }: Pick<IComment, "created_at">) => (
  <Tooltip>
    <TooltipTrigger delay={1000} className="w-fit">
      <span className="text-steel-400 text-sm">{relativeTime(created_at)}</span>
    </TooltipTrigger>
    <TooltipContent>
      <p>{new Date(created_at).toLocaleString()}</p>
    </TooltipContent>
  </Tooltip>
);
