import { FileQuestion } from "lucide-react";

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
        <ComponentIconImage component={component} />
        <p className="text-steel-50 absolute right-1 bottom-px text-sm font-semibold shadow-sm">
          {count}
        </p>
      </div>
    </TooltipTrigger>
    <TooltipContent>{component}</TooltipContent>
  </Tooltip>
);
