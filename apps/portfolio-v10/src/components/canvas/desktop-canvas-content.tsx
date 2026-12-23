import type { ReactNode } from "react";

import { renderDesktopCard } from "@/cards/render-desktop-card";
import { FunProjectGroup } from "@/components/groups/fun-project/fun-project-group";
import { SwagGroup } from "@/components/groups/swag/swag-group";
import { DesktopCanvasContentContext } from "@/context/desktop-canvas-content";

const desktopContent = {
  FunProjectGroup,
  renderCard: renderDesktopCard,
  SwagGroup,
};

export const DesktopCanvasContentProvider = ({
  children,
}: {
  children: ReactNode;
}) => (
  <DesktopCanvasContentContext.Provider value={desktopContent}>
    {children}
  </DesktopCanvasContentContext.Provider>
);
