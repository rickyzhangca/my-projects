import { SlideList } from "@/components/slide-list";
import { slides } from "@/data/slides";
import { pageMeta } from "@/lib/meta";

export const meta = () =>
  pageMeta(
    "All Slides",
    'A collection of all the "bento" summary slides created by Apple',
    "/all"
  );

export default function AllRoute() {
  return (
    <SlideList
      heading="All Apple Summary Slides"
      link="event"
      slides={slides}
    />
  );
}
