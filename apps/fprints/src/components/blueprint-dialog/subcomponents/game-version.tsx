import { Gamepad2Icon } from "lucide-react";

import type { IBlueprintDetails } from "@/supabase";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui";

export const GameVersion = ({
  game_version,
}: Pick<IBlueprintDetails, "game_version">) => (
  <Tooltip delayDuration={1000}>
    <TooltipTrigger>
      <div className="text-steel-500 flex items-center gap-1.5">
        <Gamepad2Icon className="size-4 shrink-0" />
        <p className="break-all">{game_version}</p>
      </div>
    </TooltipTrigger>
    <TooltipContent>
      <p>Created in game version {game_version}</p>
    </TooltipContent>
  </Tooltip>
);
