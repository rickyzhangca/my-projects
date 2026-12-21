import { memo, useRef } from "react";

import { IconImage } from "@/components/release/icon-image";
import type { App, Version } from "@/lib/catalog";
import { releaseTitle } from "@/lib/names";
import { followLink } from "@/lib/navigation";
import { changeIn } from "@/lib/releases";
import { cornersOf, ROUND } from "@/lib/runs";
import type { Section } from "@/lib/tree";
import { useCols } from "@/lib/use-cols";

// New icons in orange, updated ones in blue; an icon as it was in the release before goes unmarked.
const CHANGE = {
  new: { label: "New", tone: "text-orange-600" },
  updated: { label: "Updated", tone: "text-blue-600" },
} as const;

// A release's page: every app that shipped in it, with its icon there, in the sidebar's sections,
// each a grid drawn as an app's history is (its lines, its rounded outline, a cell lit under the
// mouse). Each app links to its page: a plain link for crawlers and new tabs, opened in place.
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
        <section key={g.name} aria-labelledby={`kind-${g.name}`}>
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
  return (
    <ul
      ref={ref}
      className="grid auto-rows-fr"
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
            className={`border-r border-b border-black/10 ${i < cols ? "border-t" : ""} ${i % cols === 0 ? "border-l" : ""} ${corners}`}
          >
            <a
              href={`/${a.slug}/`}
              onClick={followLink}
              className={`flex h-full flex-col items-center justify-center gap-3 p-3 text-center outline-none hover:bg-white focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-inset max-md:gap-2 max-md:p-2 ${corners}`}
            >
              <IconImage
                icon={a.icons[v.key]}
                name={`${a.name} icon in ${releaseTitle(v)}`}
                className="size-24 max-md:size-20"
              />
              <span className="flex flex-col items-center">
                <span className="line-clamp-2 text-xs font-medium">
                  {a.name}
                </span>
                {change && (
                  <span className={`text-[11px] ${CHANGE[change].tone}`}>
                    {CHANGE[change].label}
                  </span>
                )}
              </span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}
