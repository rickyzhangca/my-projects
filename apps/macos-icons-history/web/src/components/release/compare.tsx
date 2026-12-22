import { IconFigure, PLATE } from "@/components/release/icon-figure";
import { ReleaseLink } from "@/components/release/release-link";
import type { App, Version } from "@/lib/catalog";
import { releaseTitle } from "@/lib/names";

/**
 * An updated icon beside the one it replaced, on one plate; the new one is the icon the popover
 * grew out of.
 */
export function Compare({
  app,
  before,
  after,
}: {
  app: App;
  before: Version;
  after: Version;
}) {
  return (
    <div
      data-hero-box=""
      className={`grid grid-cols-2 gap-4 p-4 text-center before:bg-black/[0.03] ${PLATE}`}
    >
      <figure className="opacity-(--glass-out)">
        <IconFigure app={app} icon={app.icons[before.key]} />
        <figcaption className="mt-2 text-xs">
          <span className="block opacity-60">Before</span>
          <ReleaseLink version={before} />
        </figcaption>
      </figure>
      <figure>
        <IconFigure app={app} icon={app.icons[after.key]} hero />
        <figcaption className="mt-2 text-xs opacity-(--glass-out)">
          <span className="block opacity-60">After</span>
          {releaseTitle(after)}
        </figcaption>
      </figure>
    </div>
  );
}
