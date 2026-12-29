import { Dialog as Base } from "@base-ui/react/dialog";
import { XIcon } from "lucide-react";
import type { ComponentProps } from "react";

import { tw } from "@/utils";

import { fade } from "../popup";
import type { PartProps } from "../popup";

const Sheet = Base.Root;

const SheetTrigger = Base.Trigger;

/** A dialog that slides in from the right edge. */
const SheetContent = ({
  className,
  children,
  ...props
}: PartProps<typeof Base.Popup>) => (
  <Base.Portal>
    <Base.Backdrop
      forceRender
      className={tw("fixed inset-0 z-40 bg-black/60 duration-200", fade)}
      onClick={(event) => {
        event.stopPropagation();
      }}
    />
    <Base.Popup
      className={tw(
        "bg-steel-950 border-steel-950 fixed inset-y-0 right-0 z-40 h-full w-3/4 gap-4 border-l p-6 shadow-lg transition-transform duration-300 ease-in-out outline-none data-ending-style:translate-x-full data-ending-style:duration-200 data-starting-style:translate-x-full sm:max-w-sm",
        className
      )}
      {...props}
    >
      {children}
      <Base.Close className="absolute top-4 right-4 rounded-sm opacity-70 transition-opacity outline-none hover:opacity-100">
        <XIcon className="text-steel-50 size-6" />
        <span className="sr-only">Close</span>
      </Base.Close>
    </Base.Popup>
  </Base.Portal>
);

const SheetHeader = ({ className, ...props }: ComponentProps<"div">) => (
  <div className={tw("flex flex-col", className)} {...props} />
);

const SheetTitle = ({ className, ...props }: PartProps<typeof Base.Title>) => (
  <Base.Title
    className={tw("text-steel-50 text-lg font-semibold", className)}
    {...props}
  />
);

export { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger };
