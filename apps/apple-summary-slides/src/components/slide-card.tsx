import { ArrowRightIcon } from "lucide-react";
import { Link } from "react-router";

import type { Slide } from "@/data/slides";
import { encodeUrl } from "@/lib/url";

interface SlideCardProps {
  // The grouping the page is not about, linked under the title.
  link: "event" | "product";
  slide: Slide;
}

export const SlideCard = ({ slide, link }: SlideCardProps) => {
  const name = link === "event" ? slide.event : slide.product;
  return (
    <div className="flex flex-col gap-3 sm:gap-4">
      <div className="flex flex-col items-start pl-0.5 sm:gap-0.5">
        <h3 className="text-lg font-medium sm:text-xl">{slide.title}</h3>
        <Link
          className="group flex items-center gap-0.5 text-sm text-zinc-500 transition-colors hover:text-zinc-900"
          to={`/${link}s/${encodeUrl(name)}`}
        >
          {link === "event" ? slide.product : slide.event}
          <ArrowRightIcon
            nonScalingStroke
            className="size-3 opacity-0 transition-opacity group-hover:opacity-100"
            strokeWidth={2.5}
          />
        </Link>
      </div>
      <img
        alt={slide.title}
        className="h-auto w-full overflow-hidden border border-zinc-200"
        height={1080}
        loading="lazy"
        src={slide.imageUrl}
        width={1920}
      />
    </div>
  );
};
