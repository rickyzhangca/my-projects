import type { Version } from "../../lib/catalog.ts";
import { releaseTitle } from "../../lib/names.ts";
import { followLink } from "../../lib/navigation.ts";
import { releaseSlug } from "../../lib/releases.ts";

/** A release's name, linked to its page. */
export function ReleaseLink({ version }: { version: Version }) {
  return (
    <a
      href={`/${releaseSlug(version)}/`}
      onClick={followLink}
      className="rounded-sm text-blue-600 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-blue-500 in-data-[glass-tone=dark]:text-blue-400"
    >
      {releaseTitle(version)}
    </a>
  );
}
