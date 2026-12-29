import { Link } from "react-router";

import { reddit } from "@/assets";
import { CollectButton, CopyButton, LikeButton } from "@/components";
import { useRPCCopy } from "@/hooks";
import type { IBlueprintDetails } from "@/supabase";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui";
import { getPermalink } from "@/utils";

export const Controls = ({ blueprint }: { blueprint: IBlueprintDetails }) => {
  const rpcCopy = useRPCCopy();

  return (
    <div className="border-steel-800 bg-steel-900 flex w-full min-w-0 items-center justify-between gap-3 border-t p-3 md:p-4">
      <div className="flex min-w-0 items-center gap-2">
        <CopyButton
          content={blueprint.blueprint_string ?? ""}
          onCopy={() => {
            rpcCopy.mutate({ blueprintId: blueprint.id ?? "" });
          }}
          umamiEvent="copied"
        />
        <CollectButton blueprint={blueprint} />
        <LikeButton blueprint={blueprint} />
      </div>
      <Tooltip>
        <TooltipTrigger
          delay={80}
          className="shrink-0 transition-all duration-75 hover:scale-150 hover:rotate-6 active:scale-100 active:rotate-0"
        >
          <Link
            to={`https://www.reddit.com/r/factorio/submit?url=${getPermalink(
              blueprint.id ?? ""
            )}&title=${blueprint.title}&type=link`}
            target="_blank"
            data-umami-event="reddit-shared"
          >
            <img src={reddit} alt="Reddit" className="size-8 shrink-0" />
          </Link>
        </TooltipTrigger>
        <TooltipContent>Share to r/factorio</TooltipContent>
      </Tooltip>
    </div>
  );
};
