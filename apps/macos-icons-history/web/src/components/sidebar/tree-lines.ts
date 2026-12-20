// The sidebar's tree. Each level is indented under the one above, and a line runs down from its
// parent's chevron or icon, branching off to each row at the row's middle (and stopping at the
// last). Rows: 40 px tall with a 32 px icon for apps, 32 px with a 24 px icon for related ones.
export const LEVEL2 = "ml-[11px] pl-[11px]"; // under the section's chevron
export const LEVEL3 = "ml-[22px] pl-[11px]"; // under the app's icon
// Every row but the last carries the line on down past it (and past its own related apps); the
// last row draws it only down to its middle, wherever that is, from the row itself.
export const BRANCH2 =
  "relative not-last:before:absolute not-last:before:-left-[11px] not-last:before:top-0 not-last:before:h-full not-last:before:w-px not-last:before:bg-black/12";
export const BRANCH3 = BRANCH2;
export const TICK =
  "after:pointer-events-none after:absolute after:top-1/2 after:-left-[11px] after:h-px after:w-[9px] after:bg-black/12 [:last-child>&]:before:absolute [:last-child>&]:before:top-0 [:last-child>&]:before:-left-[11px] [:last-child>&]:before:h-1/2 [:last-child>&]:before:w-px [:last-child>&]:before:bg-black/12";
