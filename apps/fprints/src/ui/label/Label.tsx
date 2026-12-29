import type { ComponentProps } from "react";

import { tw } from "@/utils";

export const Label = ({ className, ...props }: ComponentProps<"label">) => (
  // oxlint-disable-next-line jsx-a11y/label-has-associated-control -- callers pass htmlFor
  <label
    className={tw(
      "leading-none font-medium peer-disabled:cursor-not-allowed peer-disabled:opacity-70",
      className
    )}
    {...props}
  />
);
