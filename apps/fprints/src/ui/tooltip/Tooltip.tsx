import { Tooltip as Base } from "@base-ui/react/tooltip";

import { tw } from "@/utils/tw";

import { fadeAndScale } from "../popup";
import type { PartProps } from "../popup";

const TooltipProvider = Base.Provider;

const Tooltip = Base.Root;

const TooltipTrigger = Base.Trigger;

const TooltipContent = ({
  className,
  ...props
}: PartProps<typeof Base.Popup>) => (
  <Base.Portal>
    <Base.Positioner sideOffset={4} className="z-50">
      <Base.Popup
        className={tw(
          "border-steel-950 text-steel-50 max-w-96 origin-(--transform-origin) overflow-hidden rounded-md border bg-stone-900 px-3 py-1.5 text-sm shadow-md selection:bg-white/30",
          fadeAndScale,
          className
        )}
        {...props}
      />
    </Base.Positioner>
  </Base.Portal>
);

export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger };
