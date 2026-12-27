import type { ReactNode } from "react";

import type { App, Version } from "../../lib/catalog.ts";
import { releaseTitle } from "../../lib/names.ts";
import { useIconSize } from "../../lib/use-icon-size.ts";
import { Detail } from "./detail.tsx";
import { IconImage } from "./icon-image.tsx";
import { ReleasePopover } from "./release-popover.tsx";

/**
 * A cell of a page of many apps: one app's icon in one release, its name and a `note` under it,
 * opening its details there, beside the icon it replaced (`before`) if given.
 */
export function IconCell({
  app,
  version,
  edges,
  note,
  before,
  children,
}: {
  app: App;
  version: Version;
  edges: string; // the lines and corners of the grid it draws (edgesOf)
  note?: string;
  before?: Version;
  children?: ReactNode;
}) {
  const size = useIconSize();
  return (
    <li
      className={`relative border-r border-b border-black/10 px-3 pt-8 pb-5 hover:bg-white max-md:px-2 max-md:pb-3 ${edges}`}
    >
      <div className="pointer-events-none flex flex-col items-center gap-3 text-center max-md:gap-2">
        <IconImage
          icon={app.icons[version.key]}
          name={`${app.name} icon in ${releaseTitle(version)}`}
          className={size}
        />
        <span className="flex flex-col items-center text-xs">
          <span className="line-clamp-2 font-medium">{app.name}</span>
          {note && <span className="text-[11px] text-neutral-500">{note}</span>}
        </span>
      </div>
      {children}
      <ReleasePopover
        key={`${!!before}`} // the card keeps the width it began with
        app={app}
        run={[version]}
        wide={!!before}
      >
        <Detail app={app} run={[version]} before={before} here />
      </ReleasePopover>
    </li>
  );
}
