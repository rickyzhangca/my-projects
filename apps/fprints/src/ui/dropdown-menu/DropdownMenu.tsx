import { Menu } from "@base-ui/react/menu";
import { ChevronDownIcon } from "lucide-react";
import type { ComponentProps } from "react";

import { tw } from "@/utils";

import { fadeAndScale } from "../popup";
import type { PartProps } from "../popup";

const DropdownMenu = Menu.Root;

const DropdownMenuTrigger = ({
  className,
  children,
  variant = "default",
  ...props
}: PartProps<typeof Menu.Trigger> & {
  variant?: "default" | "ghost" | "headless";
}) => (
  <Menu.Trigger
    className={tw(
      "flex h-[42px] items-center justify-between gap-2 font-medium outline-none",
      variant !== "headless" && "rounded-lg pr-3 pl-3.5",
      variant === "default" &&
        "bg-steel-300 text-steel-950 hover:bg-steel-400 active:bg-steel-500 disabled:text-steel-800",
      variant === "ghost" &&
        "text-steel-50 hover:bg-steel-950 active:bg-steel-900 disabled:text-steel-800",
      className
    )}
    {...props}
  >
    {children}
    {variant !== "headless" && (
      <ChevronDownIcon size={16} absoluteStrokeWidth />
    )}
  </Menu.Trigger>
);

type DropdownMenuContentProps = PartProps<typeof Menu.Popup> &
  Pick<ComponentProps<typeof Menu.Positioner>, "align" | "sideOffset">;

const DropdownMenuContent = ({
  className,
  align = "center",
  sideOffset = 6,
  ...props
}: DropdownMenuContentProps) => (
  <Menu.Portal>
    <Menu.Positioner align={align} sideOffset={sideOffset} className="z-40">
      <Menu.Popup
        className={tw(
          "bg-steel-950 text-steel-50 scrollbar-track-steel-900 scrollbar-thumb-steel-500 max-h-(--available-height) min-w-40 origin-(--transform-origin) overflow-hidden overflow-y-auto rounded-xl p-2 shadow-xl outline-none",
          fadeAndScale,
          className
        )}
        {...props}
      />
    </Menu.Positioner>
  </Menu.Portal>
);

const DropdownMenuItem = ({
  className,
  ...props
}: PartProps<typeof Menu.Item>) => (
  <Menu.Item
    className={tw(
      "data-highlighted:bg-steel-800 data-highlighted:text-steel-50 relative flex cursor-pointer items-center gap-2 rounded-md px-3 py-1.5 outline-none select-none data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
      className
    )}
    {...props}
  />
);

const DropdownMenuSeparator = () => (
  <Menu.Separator className="bg-steel-50/10 my-2 h-px w-full" />
);

export {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
};
