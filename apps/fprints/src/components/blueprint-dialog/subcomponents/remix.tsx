import { ExternalLinkIcon } from "lucide-react";
import { Link } from "react-router";

import { fav } from "@/assets";
import { tw } from "@/utils";

interface RemixProps {
  title: string | null;
  url: string;
}

export const Remix = ({ title, url }: RemixProps) => {
  const isFprints = url.includes("fprints.xyz");

  return (
    <Link
      className={tw(
        "bg-steel-800 text-steel-50 hover:bg-steel-700 flex items-center justify-between gap-4 rounded-lg px-4 py-3 transition-colors duration-75",
        isFprints && "justify-start px-4 py-2"
      )}
      to={url}
      target="_blank"
    >
      {isFprints && (
        <img src={fav} alt="Fprints logo" className="size-5 shrink-0" />
      )}
      <div className="flex flex-col gap-0.5">
        <p className="text-steel-400 line-clamp-1 overflow-hidden text-sm break-all text-ellipsis">
          {url}
        </p>
        {title && <p>{title}</p>}
      </div>
      {!isFprints && (
        <ExternalLinkIcon className="text-steel-400 size-4 shrink-0" />
      )}
    </Link>
  );
};
