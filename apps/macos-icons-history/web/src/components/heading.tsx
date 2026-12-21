import { type CSSProperties, type WheelEvent, memo, useRef } from "react";

import { sizes, useShrink } from "@/components/heading-shrink";
import { IconImage } from "@/components/release/icon-image";
import type { Icon } from "@/lib/catalog";

// The page's heading (an app's, or a release's), over the top of the main column (outside its
// scroller, so a pull past the column's ends leaves it still). It grows compact as the column
// scrolls (see heading-shrink). The column keeps its full height clear for it at the top (see App)
// and is masked out above the compact heading (scroll-fade-under), so the heading needs no backing
// of its own. It takes no pointer, so a wheel over it scrolls the column beneath, except on its two
// lines of text, which can be selected and pass their wheel on to the column.
const styleOf = (narrow: boolean): CSSProperties => {
  const { full, lift, pad } = sizes(narrow);
  return { top: lift, height: full, paddingLeft: pad };
};

export const Heading = memo(function Heading({
  icon,
  title,
  label,
  mono = false,
  narrow,
}: {
  icon?: Icon;
  title: string;
  /** The line under the title: an app's bundle IDs (`mono`), a release's codename and apps. */
  label: string;
  mono?: boolean;
  narrow: boolean;
}) {
  const heading = useRef<HTMLDivElement>(null);
  const column = useShrink(heading, narrow, Boolean(icon));
  // A wheel over the text scrolls the column as it would anywhere else on the heading.
  const passWheel = (e: WheelEvent) => {
    const unit = e.deltaMode === 1 ? 16 : 1; // lines (Firefox), not pixels
    column.current?.scrollBy({ left: e.deltaX * unit, top: e.deltaY * unit });
  };
  const text =
    "pointer-events-auto w-fit max-w-full origin-top-left truncate select-text";
  return (
    <div
      ref={heading}
      style={styleOf(narrow)}
      className="pointer-events-none absolute right-2.5 left-0 z-20 flex items-center gap-5 pr-8 max-md:pr-4"
    >
      {icon && (
        <IconImage
          icon={icon}
          name={title}
          className="size-24 shrink-0 origin-top-left"
        />
      )}
      <div className="min-w-0 flex-1">
        <h2
          onWheel={passWheel}
          className={`${text} text-[30px] leading-[1.2] font-semibold tracking-tight`}
        >
          {title}
        </h2>
        <p
          onWheel={passWheel}
          className={`${text} mt-1 text-xs text-neutral-500 ${mono ? "font-mono" : ""}`}
        >
          {label}
        </p>
      </div>
    </div>
  );
});
