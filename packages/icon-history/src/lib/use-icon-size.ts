import { useSite } from "./use-site.ts";

/** An icon's size in a grid. A Mac's rounded square is 824 of its picture's 1024 px, the rest a
 * margin; an icon that fills its picture is drawn at that square's size, in the same room. */
export const useIconSize = () =>
  useSite().edgeToEdge
    ? "m-[9.5px] size-[77px] max-md:m-2 max-md:size-16"
    : "size-24 max-md:size-20";
