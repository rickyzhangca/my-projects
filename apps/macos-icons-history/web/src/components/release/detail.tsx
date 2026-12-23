import { PopoverClose, PopoverTitle } from "@ui-sdk/react/popover";
import { useState } from "react";

import { Compare } from "@/components/release/compare";
import { Facts } from "@/components/release/facts";
import { PLATE } from "@/components/release/icon-figure";
import { LayeredIcon } from "@/components/release/layered-icon";
import { StyleTabs } from "@/components/release/style-tabs";
import { type App, styleOf, type Version } from "@/lib/catalog";
import { followLink } from "@/lib/navigation";

// Lit at once, not faded: swept across, two buttons fading against each other flickered. Each one's
// reach (`after`) meets the other's halfway over the gap, so the light passes straight between them.
const BUTTON =
  "relative inline-flex h-10 flex-1 cursor-pointer items-center justify-center rounded-full bg-black/5 px-5 text-sm font-semibold transition-[scale] duration-150 outline-none select-none hover:bg-black/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 active:scale-[0.97] after:absolute after:-inset-x-1 after:inset-y-0";

/**
 * A popover's contents: a run's icon, which comes apart into its layers if it has any, and what is known of it. On a release's page (`here`) it also
 * leads to the app's history, leaves out the icon's other styles, and sets an updated icon beside the one it replaced (`before`).
 */
export function Detail({
  app,
  run,
  before,
  here = false,
}: {
  app: App;
  run: Version[];
  before?: Version;
  here?: boolean;
}) {
  const [shown, setShown] = useState("light");
  const icon = app.icons[run[0].key];
  return (
    <>
      {before ? (
        <Compare app={app} before={before} after={run[0]} />
      ) : (
        <>
          <div
            data-hero-box=""
            className={`p-5 ${PLATE} ${styleOf(shown).dark ? "before:bg-neutral-800" : "before:bg-black/[0.03]"}`}
          >
            <LayeredIcon app={app} icon={icon} shown={shown} />
          </div>
          {!here && <StyleTabs icon={icon} shown={shown} onShow={setShown} />}
        </>
      )}
      <PopoverTitle className="px-1 text-base font-semibold tracking-tight">
        {app.name}
      </PopoverTitle>
      <Facts app={app} run={run} before={before} here={here} />
      <div className="flex gap-2">
        {here && (
          <a
            href={`/${app.slug}/`}
            onClick={(e) => followLink(e, { release: run[0].key })}
            className={BUTTON}
          >
            View history
          </a>
        )}
        <PopoverClose className={BUTTON}>Close</PopoverClose>
      </div>
    </>
  );
}
