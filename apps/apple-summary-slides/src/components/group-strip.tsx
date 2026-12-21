import type { ReactNode } from "react";
import { useEffect, useRef } from "react";
import { Link } from "react-router";

import type { Group } from "@/data/slides";
import { usePath } from "@/lib/path";
import { tw } from "@/lib/tw";

import { Diamond } from "./diamond";
import { scrollByItem, useScrollEdges } from "./scroll-edges";
import { Scroller } from "./scroller";

interface GroupStripProps {
  folder: "events" | "products";
  groups: Group[];
  imageClassName: string;
  imageSize: { height: number; width: number };
  label: (group: Group) => ReactNode;
}

// The scrolling row of events or products under the tabs.
export const GroupStrip = ({
  folder,
  groups,
  imageClassName,
  imageSize,
  label,
}: GroupStripProps) => {
  const pathname = usePath();
  const ref = useRef<HTMLDivElement>(null);
  const edges = useScrollEdges(ref);

  // Bring the open group into view.
  useEffect(() => {
    ref.current
      ?.querySelector(`[href="${pathname}"]`)
      ?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [pathname]);

  const scroll = (direction: -1 | 1) => {
    if (ref.current !== null) {
      scrollByItem(ref.current, direction);
    }
  };

  return (
    <div className="relative flex items-center gap-2 border-b border-zinc-300 py-3">
      {edges.left && (
        <Scroller
          onScroll={() => {
            scroll(-1);
          }}
          side="left"
        />
      )}
      {edges.right && (
        <Scroller
          onScroll={() => {
            scroll(1);
          }}
          side="right"
        />
      )}
      <div
        className="flex [scrollbar-width:none] gap-2 overflow-x-auto overscroll-contain px-3 [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
        onWheel={(event) => {
          event.currentTarget.scrollLeft += event.deltaY;
        }}
        ref={ref}
      >
        {groups.map((group) => {
          const to = `/${folder}/${group.slug}`;
          return (
            <Link
              className={tw(
                "flex w-fit snap-center flex-col items-center gap-1.5 rounded-lg border border-transparent p-1.5 text-sm transition-all duration-200 select-none",
                pathname === to && "border-zinc-300 bg-zinc-200/50"
              )}
              key={group.name}
              to={to}
            >
              <img
                alt={group.name}
                className={tw("z-10 rounded-md object-contain", imageClassName)}
                src={group.imageUrl}
                {...imageSize}
              />
              {label(group)}
            </Link>
          );
        })}
      </div>
      <Diamond position="bottom-right" />
      <Diamond position="bottom-left" />
    </div>
  );
};
