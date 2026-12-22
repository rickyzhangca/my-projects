import type { CSSProperties } from "react";

/** An item's place in the queue a popup's items come in by. */
export const place = (i: number) => {
  const style: CSSProperties & Record<`--${string}`, number> = {
    "--glass-i": i,
  };
  return style;
};
