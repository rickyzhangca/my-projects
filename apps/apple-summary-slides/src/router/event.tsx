import type { MetaArgs } from "react-router";
import { useParams } from "react-router";

import { SlideList } from "@/components/slide-list";
import { events, slidesOfEvent, summaryOfEvent } from "@/data/slides";
import { pageMeta } from "@/lib/meta";
import { pageData } from "@/lib/structured-data";

import NotFoundRoute from "./not-found";

const find = (slug = "") => events.find((event) => event.slug === slug);

export const meta = ({ params }: MetaArgs) => {
  const event = find(params.slug);
  if (event === undefined) {
    return [{ title: "Not Found - Apple Summary Slides" }];
  }
  const description =
    summaryOfEvent(event.name)?.lead ??
    `A collection of the "bento" summary slides created by Apple for ${event.name}`;
  const path = `/events/${event.slug}`;
  return [
    ...pageMeta(event.name, description, path),
    pageData({
      description,
      name: `Slides from ${event.name}`,
      path,
      slides: slidesOfEvent(event.slug),
    }),
  ];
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
