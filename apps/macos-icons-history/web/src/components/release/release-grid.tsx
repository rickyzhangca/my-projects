import { IconForbidFilled } from "@tabler/icons-react";
import { memo, useEffect, useMemo, useRef, useState } from "react";

import { IconImage } from "@/components/release/icon-image";
import { ReleasePopover } from "@/components/release/release-popover";
import type { Version, App } from "@/lib/catalog";
import { brandOf, releaseNote, releaseTitle, short } from "@/lib/names";
import { minCell, ROUND, runsOf, piecesOf } from "@/lib/runs";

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
  const [cols, setCols] = useState(6);
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) =>
      setCols(
        Math.max(
          1,
          Math.floor(e.contentRect.width / minCell(e.contentRect.width))
        )
      )
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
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
          ic = run.icon;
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
            className={`relative flex flex-col justify-center gap-3 border-r border-b border-black/10 p-3 max-md:gap-2 max-md:p-2 ${p.seam ? "border-b-transparent" : ""} ${p.row === 0 ? "border-t" : ""} ${p.col === 0 ? "border-l" : ""} ${p.corners.map((c) => ROUND[c]).join(" ")} ${on ? "bg-white" : ""}`}
          >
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
            {ic && <ReleasePopover app={app} run={run.versions} />}
          </li>
        );
      })}
    </ul>
  );
}
