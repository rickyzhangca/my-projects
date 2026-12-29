import type { ComponentProps } from "react";

import { tw } from "@/utils";

const variants = {
  default: "bg-white/15 hover:bg-white/25",
  inverted: "bg-steel-900 hover:bg-steel-800",
};

export interface TagProps extends ComponentProps<"div"> {
  variant?: keyof typeof variants;
  truncate?: boolean;
}

export const Tag = ({
  className,
  variant = "default",
  truncate = true,
  children,
  ...props
}: TagProps) => (
  <div
    className={tw(
      "text-steel-50 flex items-center rounded-full border border-transparent px-2.5 py-0.5 text-xs font-semibold transition-colors duration-75",
      variants[variant],
      className
    )}
    {...props}
  >
    <div className={tw(truncate && "min-w-0 truncate")}>{children}</div>
  </div>
);
