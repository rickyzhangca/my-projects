import { SlideList } from "@/components/slide-list";
import { slides } from "@/data/slides";
import { pageMeta } from "@/lib/meta";
import { pageData } from "@/lib/structured-data";

const DESCRIPTION =
  'A collection of all the "bento" summary slides created by Apple';

export const meta = () => [
  ...pageMeta("All Slides", DESCRIPTION, "/all"),
  pageData({
    description: DESCRIPTION,
    name: "All Apple Summary Slides",
    path: "/all",
  }),
];

export default function AllRoute() {
  return (
    <SlideList
      heading="All Apple Summary Slides"
      link="event"
      slides={slides}
    />
  );
}
