import { GlassButton } from "@my-projects/liquid-glass/glass-button";
import { ArrowLeftIcon } from "@phosphor-icons/react";

import {
  READER_BACK_BUTTON_CLASS,
  READER_GLASS_MATERIAL,
} from "@/components/documents/reader-toolbar";
import { tw } from "@/lib/utils";

/** The Close button's glass, loaded by the touch screens that show it. */
export const CanvasCloseFace = ({ onClick }: { onClick: () => void }) => (
  <GlassButton
    aria-label="Close"
    className={tw("pointer-events-auto", READER_BACK_BUTTON_CLASS)}
    data-no-collapse
    material={READER_GLASS_MATERIAL}
    onClick={onClick}
    type="button"
  >
    <ArrowLeftIcon weight="bold" />
  </GlassButton>
);
