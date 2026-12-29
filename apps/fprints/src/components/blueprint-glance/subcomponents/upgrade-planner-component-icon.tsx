import { GameIcon } from "@/components/game-icon";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui";

export const UpgradePlannerComponentIcon = ({
  component,
}: {
  component: string;
}) => (
  <Tooltip>
    <TooltipTrigger type="button">
      <div className="relative size-[44px] rounded-md bg-black/60 p-1">
        <GameIcon name={component} className="size-full" />
      </div>
    </TooltipTrigger>
    <TooltipContent>{component}</TooltipContent>
  </Tooltip>
);
