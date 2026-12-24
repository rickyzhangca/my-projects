import { memo, useMemo, useRef } from "react";

import type { App, Data, Version } from "../../lib/catalog.ts";
import { releaseTitle } from "../../lib/names.ts";
import { betaOnlyIcons, betasTitle } from "../../lib/releases.ts";
import { edgesOf } from "../../lib/runs.ts";
import { useCols } from "../../lib/use-cols.ts";
import { IconCell } from "./icon-cell.tsx";

// The icons only betas had, under the release their betas led to, the newest first. Each opens its
// details in that beta and, from them, the app's history.
export const BetaOnly = memo(function BetaOnly({ data }: { data: Data }) {
  const groups = useMemo(() => betaOnlyIcons(data.apps, data.versions), [data]);
  return (
    <div className="flex flex-col gap-8">
      {groups.map(({ release, icons }) => (
        <section key={release.key} aria-labelledby={`betas-${release.key}`}>
          <h3
            id={`betas-${release.key}`}
            className="mb-3 flex items-baseline gap-2 text-sm font-semibold text-neutral-500"
          >
            {betasTitle(release)}
            <span className="font-normal">{icons.length}</span>
          </h3>
          <BetaGrid icons={icons} />
        </section>
      ))}
    </div>
  );
});

function BetaGrid({ icons }: { icons: { app: App; version: Version }[] }) {
  const ref = useRef<HTMLUListElement>(null);
  const cols = useCols(ref);
  return (
    <ul
      ref={ref}
      className="grid"
      style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
    >
      {icons.map(({ app, version }, i) => (
        <IconCell
          key={`${app.id} ${version.key}`}
          app={app}
          version={version}
          edges={edgesOf(i, icons.length, cols)}
          note={releaseTitle(version)}
        />
      ))}
    </ul>
  );
}
