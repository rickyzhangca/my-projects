import { IconChevronDown } from "@tabler/icons-react";

import type { Version } from "../../lib/catalog.ts";
import { brandOf, short } from "../../lib/names.ts";
import type { Section } from "../../lib/tree.ts";

/** What a section's heading says: its fold, its name and how many apps it holds. */
export function SectionLabel({
  g,
  open,
  versions,
}: {
  g: Section;
  open: boolean;
  versions: Version[];
}) {
  const latest = versions.findLast((v) => v.of === undefined)!;
  return (
    <>
      <IconChevronDown
        className={`size-3.5 shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] ${open ? "" : "-rotate-90"}`}
        aria-hidden
      />
      {g.title ??
        (g.name.startsWith("Current")
          ? `${g.name === "Current apps" ? "Apps" : "Others"} in ${brandOf(latest)} ${short(latest)}`
          : g.name)}{" "}
      <span className="ml-auto font-normal">
        {g.nodes.reduce((n, x) => n + 1 + x.kids.length, 0)}
      </span>
    </>
  );
}
