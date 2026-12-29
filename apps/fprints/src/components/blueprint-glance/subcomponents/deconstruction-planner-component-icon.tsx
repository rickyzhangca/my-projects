import { FileQuestion, XIcon } from "lucide-react";

import { useCdnStore } from "@/store";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui";

const ComponentIconImage = ({ component }: { component: string }) => {
  const getCdnUrl = useCdnStore((state) => state.getCdnUrl);

  const url = getCdnUrl(component);

  if (!url) {
    return (
      <FileQuestion
        className="text-steel-600 size-5"
        absoluteStrokeWidth
        strokeWidth={1.5}
        aria-label={component}
      />
    );
  }

  return <img src={url} alt={component} className="size-full" />;
};

export const DeconstructionPlannerComponentIcon = ({
  name,
}: {
  name: string;
}) => (
  <Tooltip>
    <TooltipTrigger type="button">
      <div className="relative size-[44px] rounded-md bg-black/60 p-1">
        <ComponentIconImage component={name} />
        <XIcon
          absoluteStrokeWidth
          className="absolute right-0.5 bottom-px text-red-500 shadow-sm"
        />
      </div>
    </TooltipTrigger>
    <TooltipContent>{name}</TooltipContent>
  </Tooltip>
);
