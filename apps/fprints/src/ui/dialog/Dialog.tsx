import { Dialog as Base } from "@base-ui/react/dialog";
import type { ComponentProps } from "react";

import { tw } from "@/utils";

import { fade, fadeAndScale } from "../popup";
import type { PartProps } from "../popup";

const Dialog = Base.Root;

const DialogTrigger = Base.Trigger;

const DialogContent = ({
  className,
  ...props
}: PartProps<typeof Base.Popup>) => (
  <Base.Portal>
    <Base.Backdrop
      // Dialogs over another dialog blur it too.
      forceRender
      className={tw(
        "fixed inset-0 z-40 bg-black/10 backdrop-blur-sm duration-100",
        fade
      )}
    />
    <Base.Popup
      className={tw(
        "bg-steel-950 scrollbar-track-steel-900 scrollbar-thumb-steel-400 fixed top-1/2 left-1/2 z-40 flex max-h-[calc(100dvh-4rem)] w-full max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col gap-5 overflow-y-auto rounded-xl p-6 shadow-2xl duration-100 outline-none",
        fadeAndScale,
        className
      )}
      onKeyDown={(event) => {
        // A menu the dialog was opened from would take typing as a search of
        // its items. Escape goes on, to close the dialog.
        if (event.key !== "Escape") {
          event.stopPropagation();
        }
      }}
      {...props}
    />
  </Base.Portal>
);

const DialogHeader = ({ className, ...props }: ComponentProps<"div">) => (
  <div className={tw("flex flex-col", className)} {...props} />
);

const DialogFooter = ({ className, ...props }: ComponentProps<"div">) => (
  <div
    className={tw(
      "flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2",
      className
    )}
    {...props}
  />
);

const DialogTitle = ({ className, ...props }: PartProps<typeof Base.Title>) => (
  <Base.Title
    className={tw("text-steel-50 text-lg font-semibold", className)}
    {...props}
  />
);

export {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
};
