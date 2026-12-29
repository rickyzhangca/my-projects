import { Accordion as Base } from "@base-ui/react/accordion";
import { ChevronDown } from "lucide-react";

import { tw } from "@/utils";

import type { PartProps } from "../popup";

const Accordion = Base.Root;

const AccordionItem = Base.Item;

const AccordionTrigger = ({
  className,
  children,
  onClick,
  ...props
}: PartProps<typeof Base.Trigger>) => (
  <Base.Header className="flex">
    <Base.Trigger
      className={tw(
        "hover:bg-steel-800 flex flex-1 items-center justify-between rounded-lg px-4 py-3 text-start font-medium transition-all data-panel-open:[&>svg]:rotate-180",
        className
      )}
      onClick={(event) => {
        onClick?.(event);
        // A button inside that handled the click, such as copy, keeps it.
        if (event.defaultPrevented) {
          event.preventBaseUIHandler();
        }
      }}
      {...props}
    >
      {children}
      <ChevronDown className="text-steel-400 size-4 shrink-0 transition-transform duration-100" />
    </Base.Trigger>
  </Base.Header>
);

const AccordionContent = ({
  className,
  children,
  ...props
}: PartProps<typeof Base.Panel>) => (
  <Base.Panel
    className="h-(--accordion-panel-height) overflow-hidden text-sm transition-[height] duration-100 ease-out data-ending-style:h-0 data-starting-style:h-0"
    {...props}
  >
    <div className={tw("py-1", className)}>{children}</div>
  </Base.Panel>
);

export { Accordion, AccordionContent, AccordionItem, AccordionTrigger };
