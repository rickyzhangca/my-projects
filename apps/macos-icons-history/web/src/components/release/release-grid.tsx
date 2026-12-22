import { IconForbidFilled } from "@tabler/icons-react";
import { memo, useMemo, useRef, useState } from "react";

import { BetaHatch } from "@/components/release/beta-hatch";
import { Detail } from "@/components/release/detail";
import { IconImage } from "@/components/release/icon-image";
import { ReleasePopover } from "@/components/release/release-popover";
import type { Version, App } from "@/lib/catalog";
import { brandOf, releaseNote, releaseTitle, short } from "@/lib/names";
import { ROUND, runsOf, piecesOf } from "@/lib/runs";
import { useCols } from "@/lib/use-cols";
import { useOrigin } from "@/lib/use-origin";

// Memoised: a sidebar fold or a search leaves the main column alone.
export const History = memo(function History({
  app,
  versions,
}: {
  app: App;
  versions: Version[];
}) {
  return <ReleaseGrid app={app} versions={versions} />;
});

function ReleaseGrid({ app, versions }: { app: App; versions: Version[] }) {
  const ref = useRef<HTMLUListElement>(null);
  const cols = useCols(ref);
  const origin = useOrigin(ref, app, versions);
  const [hover, setHover] = useState<number | null>(null);
  const pieces = useMemo(
    () => piecesOf(runsOf(app, versions), cols),
    [app, versions, cols]
  );

  return (
    <ul
      ref={ref}
      className="grid auto-rows-fr"
      style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
      onPointerLeave={() => setHover(null)}
    >
      {pieces.map((p, i) => {
        const { run, versions: vs } = p,
          ic = run.icon,
          lit = vs.findIndex((v) => v.key === origin);
        const on = hover === p.id && !!ic;
        const columns = {
          gridTemplateColumns: `repeat(${vs.length}, minmax(0, 1fr))`,
        };
        return (
          <li
            key={`${p.id}-${i}`}
            style={{ gridColumn: `span ${vs.length}` }}
            // Only a mouse lights a cell: a tap would leave it lit until the next tap elsewhere.
            onPointerEnter={(e) => {
              if (e.pointerType === "mouse") setHover(p.id);
            }}
            className={`relative isolate flex flex-col justify-center gap-3 border-r border-b border-black/10 p-3 max-md:gap-2 max-md:p-2 ${p.seam ? "border-b-transparent" : ""} ${p.row === 0 ? "border-t" : ""} ${p.col === 0 ? "border-l" : ""} ${p.corners.map((c) => ROUND[c]).join(" ")} ${on ? "bg-white" : ""}`}
          >
            <BetaHatch versions={vs} />
            <div
              className={`pointer-events-none -mx-3 grid h-24 max-md:-mx-2 max-md:h-20 ${ic ? "" : "opacity-50"}`}
              style={columns}
            >
              {vs.map((v) => (
                <div key={v.key} className="grid place-items-center">
                  {ic ? (
                    <IconImage
                      icon={app.icons[v.key]}
                      name={`${app.name} icon in ${releaseTitle(v)}`}
                      className="relative size-24 max-md:size-20"
                    />
                  ) : (
                    <IconForbidFilled
                      className="size-6 text-neutral-400"
                      aria-label="Not in this release"
                    />
                  )}
                </div>
              ))}
            </div>
            <div
              className={`pointer-events-none -mx-3 grid max-md:-mx-2 ${ic ? "" : "opacity-50"}`}
              style={columns}
            >
              {vs.map((v) => (
                <span
                  key={v.key}
                  className="flex flex-col items-center px-3 text-center max-md:px-1"
                >
                  <span className="text-xs font-medium">
                    {brandOf(v)} {short(v)}
                  </span>
                  <span className="text-[11px] text-neutral-500">
                    {releaseNote(v)}
                  </span>
                </span>
              ))}
            </div>
            {p.seam !== undefined && p.seam < 1 && (
              // The run goes on in the row below: its bottom edge is open over the part it covers.
              <span
                aria-hidden
                className="absolute right-0 -bottom-px h-px bg-black/10"
                style={{ left: `${p.seam * 100}%` }}
              />
            )}
            {lit >= 0 && (
              // The release this history was opened from: lit under its icon, then let go.
              <div
                aria-hidden
                data-origin=""
                className="origin-glow pointer-events-none absolute inset-y-0 -z-10 rounded-[inherit]"
                style={{
                  left: `${(lit / vs.length) * 100}%`,
                  width: `${100 / vs.length}%`,
                }}
              />
            )}
            {ic && (
              <ReleasePopover app={app} run={run.versions}>
                <Detail app={app} run={run.versions} />
              </ReleasePopover>
            )}
          </li>
        );
      })}
    </ul>
  );
}
