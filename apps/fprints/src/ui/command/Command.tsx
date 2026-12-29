import { Autocomplete } from "@base-ui/react/autocomplete";
import { SearchIcon } from "lucide-react";
import type { ReactNode } from "react";

import { tw } from "@/utils";

import type { PartProps } from "../popup";

interface CommandProps {
  search: string;
  onSearchChange: (search: string) => void;
  children: ReactNode;
}

/** A search box over a list that is always open. The caller filters the list. */
const Command = ({ search, onSearchChange, children }: CommandProps) => (
  <Autocomplete.Root
    inline
    open
    mode="none"
    autoHighlight
    value={search}
    onValueChange={(value, { reason }) => {
      // Picking an item would put its name in the search box.
      if (reason !== "item-press") {
        onSearchChange(value);
      }
    }}
  >
    <div className="bg-steel-900 text-steel-50 flex h-full w-full flex-col overflow-hidden rounded-md">
      {children}
    </div>
  </Autocomplete.Root>
);

const CommandInput = ({
  className,
  ...props
}: PartProps<typeof Autocomplete.Input>) => (
  <div className="flex items-center px-3">
    <SearchIcon
      absoluteStrokeWidth
      strokeWidth={2}
      className="text-steel-300 mr-2 size-4 shrink-0"
    />
    <Autocomplete.Input
      className={tw(
        "placeholder:text-steel-500 flex h-11 w-full rounded-md bg-transparent py-3 text-sm outline-none",
        className
      )}
      {...props}
    />
  </div>
);

const CommandList = ({
  className,
  ...props
}: PartProps<typeof Autocomplete.List>) => (
  <Autocomplete.List
    className={tw(
      "scrollbar-track-steel-700 scrollbar-thumb-steel-400 max-h-[300px] overflow-x-hidden overflow-y-auto",
      className
    )}
    {...props}
  />
);

const CommandEmpty = ({ children }: { children: ReactNode }) => (
  <p role="status" className="text-steel-400 py-6 text-center text-sm">
    {children}
  </p>
);

interface CommandGroupProps {
  heading: string;
  className?: string;
  children: ReactNode;
}

/** A titled part of the list; the class name styles the box of its items. */
const CommandGroup = ({ heading, className, children }: CommandGroupProps) => (
  <Autocomplete.Group className="text-steel-50 border-steel-700 overflow-hidden border-t p-1">
    <Autocomplete.GroupLabel className="px-2 py-1.5 text-xs font-medium">
      {heading}
    </Autocomplete.GroupLabel>
    <div className={tw("flex px-2 pt-1 pb-2", className)}>{children}</div>
  </Autocomplete.Group>
);

const CommandItem = ({
  className,
  ...props
}: PartProps<typeof Autocomplete.Item>) => (
  <Autocomplete.Item
    className={tw(
      "data-highlighted:outline-steel-300 flex cursor-pointer items-center border border-transparent text-sm outline-2 outline-transparent transition-colors duration-100 select-none",
      className
    )}
    {...props}
  />
);

export {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
};
