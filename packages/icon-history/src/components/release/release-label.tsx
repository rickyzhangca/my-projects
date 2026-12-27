import type { Version } from "../../lib/catalog.ts";
import { brandOf, releaseNote, short, stageOf } from "../../lib/names.ts";

// A release's name under its icon, over its codename and year. A beta has its stage there instead;
// its year is on its own page.
export function ReleaseLabel({ version: v }: { version: Version }) {
  const beta = v.of === undefined ? undefined : stageOf(v);
  return (
    <span className="flex flex-col items-center px-3 text-center max-md:px-1">
      <span className="text-xs font-medium">
        {brandOf(v)} {beta ? beta.release : short(v)}
      </span>
      <span className="text-[11px] text-neutral-500">
        {beta ? beta.stage : releaseNote(v)}
      </span>
    </span>
  );
}
