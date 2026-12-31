import type { MetaArgs } from "react-router";
import { useParams } from "react-router";

import { SlideList } from "@/components/slide-list";
import { events, slidesOfEvent, summaryOfEvent } from "@/data/slides";
import { pageMeta } from "@/lib/meta";

import NotFoundRoute from "./not-found";

const find = (slug = "") => events.find((event) => event.slug === slug);

export const meta = ({ params }: MetaArgs) => {
  const event = find(params.slug);
  return event === undefined
    ? [{ title: "Not Found - Apple Summary Slides" }]
    : pageMeta(
        event.name,
        summaryOfEvent(event.name)?.lead ??
          `A collection of the "bento" summary slides created by Apple for ${event.name}`,
        `/events/${event.slug}`
      );
};

export default function EventRoute() {
  const { slug } = useParams();
  const event = find(slug);
  if (event === undefined) {
    return <NotFoundRoute />;
  }
  return (
    <SlideList
      heading={`Slides from ${event.name}`}
      link="event"
      slides={slidesOfEvent(event.slug)}
      summary={summaryOfEvent(event.name)}
    />
  );
}
