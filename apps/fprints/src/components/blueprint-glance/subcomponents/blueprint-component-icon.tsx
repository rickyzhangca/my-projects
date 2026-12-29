import { GameIcon } from "@/components/game-icon";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui";

export const BlueprintComponentIcon = ({
  component,
  count,
}: {
  component: string;
  count: number;
}) => (
  <Tooltip>
    <TooltipTrigger type="button">
      <div className="relative size-[44px] rounded-md bg-black/60 p-1">
        <GameIcon name={component} className="size-full" />
        <p className="text-steel-50 absolute right-1 bottom-px text-sm font-semibold shadow-sm">
          {count}
        </p>
      </div>
    </TooltipTrigger>
    <TooltipContent>{component}</TooltipContent>
  </Tooltip>
);
