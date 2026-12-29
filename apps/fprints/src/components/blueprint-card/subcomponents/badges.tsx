import { LockIcon, BookIcon } from "lucide-react";

import { crashSite } from "@/assets";
import type { IBlueprintCard } from "@/supabase";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui";

export const Badges = ({ blueprint }: { blueprint: IBlueprintCard }) => (
  <div className="absolute right-1.5 bottom-1.5 z-10 flex items-center gap-1">
    {blueprint.meta?.includes("first-100") && (
      <Tooltip>
        <TooltipTrigger className="text-steel-950 rounded bg-amber-400 p-1">
          <img src={crashSite} alt="crash-site" className="size-4" />
        </TooltipTrigger>
        <TooltipContent>
          Was at the crash site
          <p className="text-steel-400">
            The first 100 blueprints shared in Fprints
          </p>
        </TooltipContent>
      </Tooltip>
    )}
    {blueprint.type === "blueprint_book" && (
      <div className="text-steel-50 rounded bg-sky-600 p-1">
        <BookIcon size={16} />
      </div>
    )}
    {!blueprint.is_public && (
      <div className="bg-steel-200 text-steel-950 rounded p-1">
        <LockIcon size={16} />
      </div>
    )}
  </div>
);
