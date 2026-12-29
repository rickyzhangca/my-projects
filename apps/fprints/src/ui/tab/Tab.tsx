import { Tabs as Base } from "@base-ui/react/tabs";

import { tw } from "@/utils";

import type { PartProps } from "../popup";
import { ScrollArea } from "../scroll-area";

const Tabs = Base.Root;

const TabsList = ({ className, ...props }: PartProps<typeof Base.List>) => (
  <ScrollArea>
    <Base.List
      className={tw("flex h-10 w-full items-center", className)}
      {...props}
    />
  </ScrollArea>
);

const TabsTrigger = ({ className, ...props }: PartProps<typeof Base.Tab>) => (
  <Base.Tab
    className={tw(
      "text-steel-300 data-active:bg-steel-950 data-active:text-steel-50 not-data-active:hover:text-steel-200 flex h-full items-center justify-center gap-1.5 rounded-full px-4 text-sm font-medium whitespace-nowrap transition-all duration-75 not-data-active:hover:bg-white/5 focus-visible:outline-none data-disabled:pointer-events-none data-disabled:opacity-50",
      className
    )}
    {...props}
  />
);

const TabsContent = ({ className, ...props }: PartProps<typeof Base.Panel>) => (
  <Base.Panel
    className={tw("focus-visible:outline-none", className)}
    {...props}
  />
);

export { Tabs, TabsContent, TabsList, TabsTrigger };
