import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup as Base } from "@base-ui/react/toggle-group";
import type { ReactNode } from "react";

import { tw } from "@/utils";

import type { PartProps } from "../popup";

interface ToggleGroupProps {
  /** The pressed item, or "" for none. */
  value: string;
  onValueChange: (value: string) => void;
  className?: string;
  children: ReactNode;
}

/** Buttons of which one at most is pressed. */
const ToggleGroup = ({
  value,
  onValueChange,
  className,
  children,
}: ToggleGroupProps) => (
  <Base
    value={value ? [value] : []}
    onValueChange={([pressed]) => {
      onValueChange(pressed ?? "");
    }}
    className={tw("flex items-center justify-center gap-1", className)}
  >
    {children}
  </Base>
);

const ToggleGroupItem = ({ className, ...props }: PartProps<typeof Toggle>) => (
  <Toggle
    className={tw(
      "data-pressed:bg-fern-400 data-pressed:hover:bg-fern-500 text-steel-50 data-pressed:text-steel-950 inline-flex h-[42px] min-w-[42px] items-center justify-center gap-2 rounded-md bg-white/15 transition-colors duration-50 outline-none hover:bg-white/20 active:bg-white/30",
      className
    )}
    {...props}
  />
);

export { ToggleGroup, ToggleGroupItem };
