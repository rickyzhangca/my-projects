import { memo } from "react";

import { IconImage } from "@/components/release/icon-image";
import { TICK } from "@/components/sidebar/tree-lines";
import type { Version, App } from "@/lib/catalog";
import { latestIcon, spanLabel } from "@/lib/tree";

// Memoised: a section that folds or a choice elsewhere leaves its rows alone.
export const AppRow = memo(function AppRow({
  a,
  on,
  big = false,
  sub,
  at,
  versions,
  onChoose,
}: {
  a: App;
  on: boolean;
  big?: boolean;
  sub: boolean;
  /** The release the list is filtered to: the app's icon there, not its newest. */
  at?: string;
  versions: Version[];
  onChoose: (a: App) => void;
}) {
  const icon = (at && a.icons[at]) || latestIcon(a, versions);
  const size = big ? "size-8" : "size-6";
  return (
    <div
      id={`app-${a.id}`}
      role="option"
      aria-selected={on}
      onClick={() => onChoose(a)}
      className={`relative flex cursor-pointer items-center gap-2.5 rounded-lg px-1.5 py-1 select-none active:bg-black/[0.1] ${TICK} ${on ? "bg-black/[0.08]" : "hover:bg-black/[0.04]"}`}
    >
      {icon ? (
        <IconImage icon={icon} name="" mini className={`${size} shrink-0`} />
      ) : (
        <span className={`${size} shrink-0`} />
      )}
      <span className="min-w-0">
        <span className="block truncate">{a.name}</span>
        {/* Still shipping: the span needs no saying. */}
        {sub && (
          <span className="block truncate text-neutral-500">
            {spanLabel(a, versions)}
          </span>
        )}
      </span>
    </div>
  );
});
