import type { ComponentProps, JSXElementConstructor } from "react";

/** A Base UI part's props, with class names as plain strings. */
export type PartProps<Part extends JSXElementConstructor<any>> = Omit<
  ComponentProps<Part>,
  "className"
> & { className?: string };

/** How everything that opens over the page fades in and out. */
export const fade =
  "transition-opacity data-ending-style:opacity-0 data-starting-style:opacity-0";

export const fadeAndScale =
  "transition-[opacity,scale] data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0";
