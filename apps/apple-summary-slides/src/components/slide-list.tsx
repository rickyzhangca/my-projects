import type { Slide, Summary } from "@/data/slides";

import { SlideCard } from "./slide-card";
import { Tabs } from "./tabs";

interface SlideListProps {
  heading: string;
  link: "event" | "product";
  slides: Slide[];
  summary?: Summary;
}

// A page of slides under the tab bar.
export const SlideList = ({
  heading,
  link,
  slides,
  summary,
}: SlideListProps) => (
  <div>
    <Tabs />
    <div className="flex flex-col gap-6 p-3 sm:gap-8 md:p-5 xl:p-6">
      <h2 className="sr-only">{heading}</h2>
      {summary !== undefined && (
        <p className="max-w-3xl pl-0.5 text-zinc-600">
          {summary.lead} {summary.detail}
        </p>
      )}
      {slides.map((slide) => (
        <SlideCard key={slide.id} link={link} slide={slide} />
      ))}
    </div>
  </div>
);
