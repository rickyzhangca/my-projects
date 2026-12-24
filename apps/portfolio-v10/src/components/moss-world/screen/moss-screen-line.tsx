import { ArrowUpRightIcon } from "@phosphor-icons/react";
import { motion, useIsPresent } from "motion/react";
import type { CSSProperties, MouseEvent } from "react";

import { trackProjectLink } from "@/lib/analytics";
import type { MossProject } from "@/lib/moss/moss-project";

import { restPx } from "../renderer/moss-rest-px";

interface MossScreenLineProps {
  onNextSlide: () => void;
  project: MossProject;
  style: CSSProperties;
}

const SHOWN = { opacity: 1 };
const HIDDEN = { opacity: 0 };
/** Long and even: the two lines trade places without either going dark. */
const CROSSFADE = { duration: 0.36, ease: "easeInOut" } as const;

const trackTitleClick = (event: MouseEvent<HTMLAnchorElement>) =>
  trackProjectLink(event.currentTarget.dataset.project ?? "", "title");

/**
 * A project's linked title and its blurb, as one line laid over the line it
 * takes the place of: they fade into each other where they stand.
 */
export const MossScreenLine = ({
  onNextSlide,
  project,
  style,
}: MossScreenLineProps) => {
  const isPresent = useIsPresent();
  return (
    <motion.div
      animate={SHOWN}
      aria-hidden={isPresent ? undefined : true}
      className="col-start-1 row-start-1 flex min-w-0 items-baseline whitespace-nowrap"
      exit={HIDDEN}
      inert={!isPresent}
      initial={HIDDEN}
      style={{ columnGap: restPx(24) }}
      transition={CROSSFADE}
    >
      <h2 className="shrink-0 font-semibold text-white" style={style}>
        <a
          className="pointer-events-auto inline-flex items-center gap-1 rounded-xs hover:underline"
          data-project={project.id}
          href={project.url}
          onClick={trackTitleClick}
          rel="noopener noreferrer"
          target="_blank"
        >
          <span>{project.title}</span>
          <ArrowUpRightIcon
            aria-hidden="true"
            className="shrink-0"
            size="0.8em"
            weight="bold"
          />
        </a>
      </h2>
      {project.slides.length > 1 ? (
        <button
          className="pointer-events-auto sr-only focus:not-sr-only focus:w-fit focus:rounded-sm focus:bg-white focus:px-2 focus:py-1 focus:text-[12px] focus:text-neutral-950"
          onClick={onNextSlide}
          type="button"
        >
          Next project slide
        </button>
      ) : null}
      <p
        className="min-w-0 flex-1 truncate text-right text-white/75"
        style={style}
      >
        {project.summary}
      </p>
    </motion.div>
  );
};
