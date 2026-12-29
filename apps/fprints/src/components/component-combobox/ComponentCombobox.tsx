import { ChevronsUpDownIcon } from "lucide-react";
import { useState } from "react";

import { ComponentIcon } from "@/components/component-icon";
import { componentsData } from "@/data";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  Popover,
  PopoverContent,
  PopoverTrigger,
  ScrollArea,
} from "@/ui";
import { matchesSearch, tw } from "@/utils";

interface ComponentComboboxProps {
  value: string[];
  onChange: (value: string[]) => void;
  multiline?: boolean;
  className?: string;
  placeholder?: string;
  mode: "include" | "exclude";
}

export const ComponentCombobox = ({
  value,
  onChange,
  multiline,
  className,
  placeholder,
  mode,
}: ComponentComboboxProps) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const pickedVariant = mode === "include" ? "positive" : "negative";

  const groups = Object.entries(componentsData)
    .map(([group, rows]) => ({
      group,
      rows: rows
        .map((row) => row.filter((name) => matchesSearch(name, search)))
        .filter((row) => row.length > 0),
    }))
    .filter(({ rows }) => rows.length > 0);

  const components =
    value.length > 0 ? (
      value.map((component) => (
        <ComponentIcon key={component} component={component} variant="ghost" />
      ))
    ) : (
      <p className="text-steel-500 shrink-0 select-none">
        {placeholder ?? "Select one or more components"}
      </p>
    );

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setSearch("");
      }}
    >
      <PopoverTrigger
        nativeButton={false}
        render={<div />}
        className={tw(
          "bg-steel-200 active:bg-steel-100 flex min-w-0 items-center justify-between gap-1 rounded-lg px-3 transition-colors duration-100 hover:cursor-pointer",
          multiline ? "min-h-14 py-2" : "h-14",
          className
        )}
      >
        {multiline ? (
          <div className="flex flex-wrap gap-1">{components}</div>
        ) : (
          <ScrollArea alwaysShowBar>
            <div className="flex gap-1">{components}</div>
          </ScrollArea>
        )}
        <ChevronsUpDownIcon
          absoluteStrokeWidth
          strokeWidth={2.5}
          className="text-steel-500 ml-2 size-4 shrink-0"
        />
      </PopoverTrigger>
      <PopoverContent className="w-(--anchor-width) p-0" side="top">
        <Command search={search} onSearchChange={setSearch}>
          <CommandInput placeholder="Search components..." />
          <CommandList>
            {groups.length === 0 && (
              <CommandEmpty>No components found</CommandEmpty>
            )}
            {groups.map(({ group, rows }) => (
              <CommandGroup key={group} heading={group} className="flex-col">
                {rows.map((row) => (
                  <div key={row[0]} className="flex flex-wrap gap-0.5">
                    {row.map((component) => (
                      <CommandItem
                        className="rounded-md"
                        key={component}
                        value={component}
                        aria-label={component}
                        onClick={() => {
                          onChange(
                            value.includes(component)
                              ? value.filter((c) => c !== component)
                              : [...value, component]
                          );
                        }}
                      >
                        <ComponentIcon
                          component={component}
                          variant={
                            value.includes(component)
                              ? pickedVariant
                              : "default"
                          }
                        />
                      </CommandItem>
                    ))}
                  </div>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
};
