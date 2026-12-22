import type { ComponentType } from "react";

import { pictureAt } from "@/backdrops/pictures";
import type { Backdrop as Name } from "@/scenes/types";

const range = (length: number) => Array.from({ length }, (_, i) => i);

const PROSE =
  "Glass bends what is behind it at its rim and leaves its middle clear. Over text the shadow is deeper, so the edge still reads; over a blank page it is faint. ";

const Text = () => (
  <div className="columns-[18rem] gap-8 p-6 text-[13px]/[18px]">
    {range(60).map((i) => (
      <p key={i} className="mb-3">
        {PROSE.repeat(2)}
      </p>
    ))}
  </div>
);

const Pictures = ({ rows = 24 }: { rows?: number }) => (
  <div className="grid grid-cols-[repeat(auto-fill,96px)] justify-center gap-4 p-4">
    {range(rows * 12).map((i) => (
      <img
        key={i}
        src={pictureAt(i * 5 + Math.floor(i / 12))}
        alt=""
        className="size-24"
      />
    ))}
  </div>
);

const LINES =
  "h-[2400px] bg-white bg-[linear-gradient(to_right,#2563eb_1px,transparent_1px),linear-gradient(to_bottom,#ef4444_1px,transparent_1px)] bg-[size:16px_16px] dark:bg-neutral-900";

const Moving = () => (
  <div className="relative h-[2400px] overflow-hidden">
    {range(24).map((i) => (
      <div
        key={i}
        className="lab-drift absolute"
        style={{ top: i * 104, animationDelay: `${i * -0.7}s` }}
      >
        <img src={pictureAt(i)} alt="" className="size-24" />
      </div>
    ))}
  </div>
);

/** Blank page, then pictures: scroll, and a shadow that adapts follows. */
const Halves = () => (
  <>
    <div className="h-screen" />
    <Pictures rows={6} />
    <div className="h-screen" />
  </>
);

const KINDS: Record<Name, ComponentType> = {
  blank: () => <div className="h-[2400px]" />,
  text: Text,
  pictures: Pictures,
  lines: () => <div className={LINES} />,
  dark: () => (
    <div className="h-[2400px] bg-[linear-gradient(160deg,#0f172a,#1e3a8a_45%,#7c2d12)]" />
  ),
  halves: Halves,
  moving: Moving,
};

/** What the glass lies over. It scrolls with the page, under glass that stays. */
export const Backdrop = ({ name }: { name: Name }) => {
  const Kind = KINDS[name];
  return <Kind />;
};
