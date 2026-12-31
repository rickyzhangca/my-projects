import NumberFlow, { type Format } from "@number-flow/react";
import { AnimatePresence } from "motion/react";

import type { MossProject } from "@/lib/moss/moss-project";
import {
  MOSS_INFO_HEIGHT_PX,
  MOSS_INFO_STRIP,
} from "@/lib/moss/moss-screen-layout";

import { restPx } from "../renderer/moss-rest-px";
import { MossScreenLine } from "./moss-screen-line";

interface MossScreenInfoProps {
  index: number;
  onNextSlide: () => void;
  projects: readonly MossProject[];
}

const BODY = {
  fontSize: "var(--moss-body)",
  lineHeight: restPx(MOSS_INFO_HEIGHT_PX),
};
/** A year, not a quantity: no thousands separator. */
const YEAR_FORMAT: Format = { useGrouping: false };
/** What the line leaves of the strip, split evenly (`getMossInfoPadding`). */
const PADDING = `calc((${MOSS_INFO_STRIP.toFixed(3)}px - ${restPx(MOSS_INFO_HEIGHT_PX)}) / 2)`;

/**
 * The strip under the screenshot: the year and the linked title as wide as
 * they need on the left, the blurb on one line filling the rest, centred in
 * the strip with the same space on every side. From one project to the next
 * the year rolls and the rest crossfades; its figures are all of one width, so
 * nothing beside it moves.
 */
export const MossScreenInfo = ({
  index,
  onNextSlide,
  projects,
}: MossScreenInfoProps) => {
  const project = projects[index] ?? projects[0];
  return (
    <div
      // Dimmed at night as white is in the screenshot (`screenLight`).
      className="absolute inset-x-0 bottom-0 flex items-center dark:opacity-85"
      data-moss-strip=""
      style={{
        columnGap: restPx(8),
        height: MOSS_INFO_STRIP,
        paddingInline: PADDING,
      }}
    >
      <NumberFlow
        className="shrink-0 font-semibold text-white/50 tabular-nums"
        format={YEAR_FORMAT}
        style={BODY}
        value={project.year}
      />
      <div className="grid min-w-0 flex-1 grid-cols-1" data-moss-line="">
        <AnimatePresence initial={false}>
          <MossScreenLine
            key={project.id}
            onNextSlide={onNextSlide}
            project={project}
            style={BODY}
          />
        </AnimatePresence>
      </div>
    </div>
  );
};
