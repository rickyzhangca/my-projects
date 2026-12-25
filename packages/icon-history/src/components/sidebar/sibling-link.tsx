import { IconArrowUpRight } from "@tabler/icons-react";

import { useSite } from "../../lib/use-site.ts";

/** The other archive's site, in a new tab: a row under the list, the width of the sidebar. */
export function SiblingLink() {
  const { sibling } = useSite();
  return (
    <a
      href={sibling.url}
      target="_blank"
      rel="noopener"
      className="group/sibling flex h-11 shrink-0 items-center justify-between border-t border-black/[0.08] px-4.5 outline-none select-none hover:bg-black/[0.04] focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-inset active:bg-black/[0.1]"
    >
      {sibling.name}
      <IconArrowUpRight
        className="size-4 text-neutral-500 group-hover/sibling:text-neutral-900"
        aria-hidden
      />
    </a>
  );
}
