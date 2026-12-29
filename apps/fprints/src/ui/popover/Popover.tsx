import { Popover as Base } from "@base-ui/react/popover";
import type { ComponentProps } from "react";

import { tw } from "@/utils";

import { fadeAndScale } from "../popup";
import type { PartProps } from "../popup";

const Popover = Base.Root;

const PopoverTrigger = Base.Trigger;

type PopoverContentProps = PartProps<typeof Base.Popup> &
  Pick<ComponentProps<typeof Base.Positioner>, "align" | "side" | "sideOffset">;

const PopoverContent = ({
  className,
  align = "center",
  side = "bottom",
  sideOffset = 4,
  ...props
}: PopoverContentProps) => (
  <Base.Portal>
    <Base.Positioner
      align={align}
      side={side}
      sideOffset={sideOffset}
      className="z-50"
    >
      <Base.Popup
        className={tw(
          "border-steel-800 bg-steel-900 text-steel-950 min-w-72 origin-(--transform-origin) rounded-lg border p-4 shadow-xl outline-none",
          fadeAndScale,
          className
        )}
        {...props}
      />
    </Base.Positioner>
  </Base.Portal>
);

export { Popover, PopoverContent, PopoverTrigger };
