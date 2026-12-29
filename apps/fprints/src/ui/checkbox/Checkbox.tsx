import { Checkbox as Base } from "@base-ui/react/checkbox";
import { CheckIcon } from "lucide-react";

import { tw } from "@/utils/tw";

import type { PartProps } from "../popup";

export const Checkbox = ({
  className,
  ...props
}: PartProps<typeof Base.Root>) => (
  <Base.Root
    className={tw(
      "peer border-steel-50 data-checked:bg-steel-50 data-checked:text-steel-950 size-4 shrink-0 rounded-sm border outline-none data-disabled:cursor-not-allowed data-disabled:opacity-50",
      className
    )}
    {...props}
  >
    <Base.Indicator className="flex items-center justify-center text-current">
      <CheckIcon className="size-3.5" absoluteStrokeWidth strokeWidth={3} />
    </Base.Indicator>
  </Base.Root>
);
