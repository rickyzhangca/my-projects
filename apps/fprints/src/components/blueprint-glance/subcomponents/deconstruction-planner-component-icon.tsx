import { XIcon } from "lucide-react";

import { GameIcon } from "@/components/game-icon";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui";

export const DeconstructionPlannerComponentIcon = ({
  name,
}: {
  name: string;
}) => (
  <Tooltip>
    <TooltipTrigger type="button">
      <div className="relative size-[44px] rounded-md bg-black/60 p-1">
        <GameIcon name={name} className="size-full" />
        <XIcon
          absoluteStrokeWidth
          className="absolute right-0.5 bottom-px text-red-500 shadow-sm"
        />
      </div>
    </TooltipTrigger>
    <TooltipContent>{name}</TooltipContent>
  </Tooltip>
);
