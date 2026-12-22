import { memo, useRef } from "react";

import { Detail } from "@/components/release/detail";
import { IconImage } from "@/components/release/icon-image";
import { ReleasePopover } from "@/components/release/release-popover";
import { StillBadge } from "@/components/release/still-badge";
import type { App, Version } from "@/lib/catalog";
import { releaseTitle } from "@/lib/names";
import { changeIn, releaseBefore } from "@/lib/releases";
import { cornersOf, ROUND } from "@/lib/runs";
import type { Section } from "@/lib/tree";
import { useCols } from "@/lib/use-cols";

// New icons in orange, updated ones in blue; an icon as it was in the release before goes unmarked.
const CHANGE = {
  new: { label: "New", tone: "bg-orange-500" },
  updated: { label: "Updated", tone: "bg-blue-500" },
} as const;

// A release's page: every app that shipped in it, with its icon there, in the sidebar's sections,
// each a grid drawn as an app's history is (its lines, its rounded outline, a cell lit under the
// mouse). Each icon opens its details there, an updated one beside the icon it replaced, and from
// them the app's history. (Crawlers find the plain links in the static page.)
export const ReleaseApps = memo(function ReleaseApps({
  sections,
  versions,
  at,
}: {
  sections: Section[];
  versions: Version[];
  /** The release's index in `versions`. */
  at: number;
}) {
  return (
    <div className="flex flex-col gap-8">
      {sections.map((g) => (
        // Keyed by the release too, so a popover left open does not carry over to the next one.
        <section
          key={`${versions[at].key} ${g.name}`}
          aria-labelledby={`kind-${g.name}`}
        >
          <h3
            id={`kind-${g.name}`}
            className="mb-3 flex items-baseline gap-2 text-sm font-semibold text-neutral-500"
          >
            {g.name}
            <span className="font-normal">
              {g.nodes.reduce((n, x) => n + 1 + x.kids.length, 0)}
            </span>
          </h3>
          <KindGrid
            apps={g.nodes.flatMap((n) => [n.app, ...n.kids])}
            versions={versions}
            at={at}
          />
        </section>
      ))}
    </div>
  );
});

function KindGrid({
  apps,
  versions,
  at,
}: {
  apps: App[];
  versions: Version[];
  at: number;
}) {
  const ref = useRef<HTMLUListElement>(null);
  const cols = useCols(ref);
  const v = versions[at];
  const before = releaseBefore(versions, at);
  return (
    <ul
      ref={ref}
      className="grid"
      style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
    >
      {apps.map((a, i) => {
        const change = changeIn(a, versions, at);
        const corners = cornersOf(i, apps.length, cols)
          .map((c) => ROUND[c])
          .join(" ");
        return (
          <li
            key={a.id}
            className={`relative border-r border-b border-black/10 px-3 pt-8 pb-5 hover:bg-white max-md:px-2 max-md:pb-3 ${i < cols ? "border-t" : ""} ${i % cols === 0 ? "border-l" : ""} ${corners}`}
          >
            <div className="pointer-events-none flex flex-col items-center gap-3 text-center max-md:gap-2">
              <IconImage
                icon={a.icons[v.key]}
                name={`${a.name} icon in ${releaseTitle(v)}`}
                className="size-24 max-md:size-20"
              />
              <span className="line-clamp-2 text-xs font-medium">{a.name}</span>
            </div>
            {change && (
              // In the corner, above the icon, so the names of a row stay on one line.
              <StillBadge
                className={`absolute top-2 right-2 text-white ${CHANGE[change].tone}`}
              >
                {CHANGE[change].label}
              </StillBadge>
            )}
            <ReleasePopover
              key={`${change === "updated" && !!before}`} // the card keeps the width it began with
              app={a}
              run={[v]}
              wide={change === "updated" && !!before}
            >
              <Detail
                app={a}
                run={[v]}
                before={change === "updated" ? before : undefined}
                here
              />
            </ReleasePopover>
          </li>
        );
      })}
    </ul>
  );
}
