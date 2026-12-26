import { GlassCard } from "@my-projects/liquid-glass/glass-card";
import { surfaceCard } from "@my-projects/liquid-glass/glass-popup";
import { usePanelDark } from "@my-projects/liquid-glass/glass-surface";
import {
  MenuItem,
  MenuSub,
  MenuSubContent,
  MenuSubTrigger,
} from "@ui-sdk/react/menu";
import type { CSSProperties } from "react";

import { cornerStyle } from "@/scenes/corner";
import type { Corner } from "@/scenes/corner";

const ROW =
  "relative flex h-8 cursor-pointer items-center justify-between rounded-[10px] px-2.5 outline-none select-none data-[highlighted]:bg-black/[0.06] data-[open]:bg-black/[0.06]";

/** The submenu's card: the glass of the surface it lies beside. */
const useCard = (frame?: boolean) => {
  const { optics, ...card } = surfaceCard(usePanelDark(), frame);
  return { ...card, optics: { ...optics, shadowAdapt: 1 } };
};

/** The menu's rows; the second opens a submenu beside it. */
export const MenuRows = ({
  place,
  corner,
  frame,
}: {
  place: (i: number) => CSSProperties;
  corner: Corner;
  frame?: boolean;
}) => {
  const card = useCard(frame);
  return (
    <>
      <MenuItem data-glass-item="" style={place(0)} className={ROW}>
        Copy
      </MenuItem>
      <MenuSub>
        <MenuSubTrigger data-glass-item="" style={place(1)} className={ROW}>
          Share
          <span aria-hidden>›</span>
        </MenuSubTrigger>
        <MenuSubContent
          data-glass-skip=""
          sideOffset={14}
          alignOffset={-6}
          render={
            <GlassCard
              {...card}
              className="rounded-lab z-40 w-44 overflow-visible! p-1.5 text-[13px] outline-none"
              style={cornerStyle(corner)}
            />
          }
        >
          {["Mail", "Messages", "Notes"].map((name) => (
            <MenuItem key={name} className={ROW}>
              {name}
            </MenuItem>
          ))}
        </MenuSubContent>
      </MenuSub>
      {["Rename", "Duplicate", "Move", "Archive", "Delete"].map((name, i) => (
        <MenuItem
          key={name}
          data-glass-item=""
          style={place(i + 2)}
          className={ROW}
        >
          {name}
        </MenuItem>
      ))}
    </>
  );
};
