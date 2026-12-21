import { Link } from "react-router";

import type { Group } from "@/data/slides";
import { events, products } from "@/data/slides";
import { usePath } from "@/lib/path";
import { tw } from "@/lib/tw";

import { GroupStrip } from "./group-strip";

const TABS = [
  { label: "All slides", to: "/all", value: "all" },
  { label: "By events", to: `/events/${events[0]?.slug}`, value: "events" },
  {
    label: "By products",
    to: `/products/${products[0]?.slug}`,
    value: "products",
  },
] as const;

// "Apple Event April 2021" reads as "Apple Event" over "April 2021".
const KINDS = [
  { gap: "gap-0.5", kind: "Apple Event", prefix: "Apple Event " },
  { gap: "gap-1", kind: "Announcement", prefix: "Apple Announcement " },
  { gap: "gap-1", kind: "WWDC", prefix: "WWDC " },
];

const EventLabel = ({ name }: Group) => {
  const match = KINDS.find(({ prefix }) => name.startsWith(prefix));
  if (match === undefined) {
    return <p className="text-sm">{name}</p>;
  }
  return (
    <div className={tw("flex flex-col items-center", match.gap)}>
      <p className="text-sm">{match.kind}</p>
      <p className="text-xs font-medium text-zinc-400">
        {name.slice(match.prefix.length)}
      </p>
    </div>
  );
};

const ProductLabel = ({ name }: Group) => <p className="text-sm">{name}</p>;

export const Tabs = () => {
  const pathname = usePath();
  const active =
    TABS.find(({ value }) => pathname.startsWith(`/${value}`))?.value ??
    "events";

  return (
    <div>
      <nav className="relative inline-flex w-full px-2 pt-2">
        {TABS.map((tab) => (
          <Link
            aria-current={active === tab.value ? "page" : undefined}
            className={tw(
              "inline-flex items-center justify-center rounded-t-md border-x border-t border-transparent px-3 py-2 text-sm font-medium whitespace-nowrap text-zinc-500 transition-all hover:text-zinc-900",
              active === tab.value &&
                "border-zinc-300 bg-zinc-100 text-zinc-900"
            )}
            key={tab.value}
            to={tab.to}
          >
            {tab.label}
          </Link>
        ))}
        <div className="absolute inset-x-0 bottom-0 -z-10 h-px bg-zinc-300" />
        <div className="absolute inset-0 bottom-0 -z-20 bg-zinc-200" />
      </nav>
      {active === "events" && (
        <GroupStrip
          folder="events"
          groups={events}
          imageClassName="h-[76px] min-w-[120px]"
          imageSize={{ height: 76, width: 120 }}
          label={EventLabel}
        />
      )}
      {active === "products" && (
        <GroupStrip
          folder="products"
          groups={products}
          imageClassName="my-1 h-[48px] min-w-[92px]"
          imageSize={{ height: 48, width: 92 }}
          label={ProductLabel}
        />
      )}
    </div>
  );
};
