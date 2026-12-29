import type { SwappableMap } from "@/components";

import { Swappables } from "./swappables";

interface SwappablesGroupProps {
  group: keyof SwappableMap;
  swappableMap: SwappableMap;
  setSwappableMap: (swappableMap: SwappableMap) => void;
}

export const SwappablesGroup = ({
  group,
  swappableMap,
  setSwappableMap,
}: SwappablesGroupProps) => (
  <div className="flex flex-col gap-2">
    <p className="bg-steel-800 text-steel-50 w-fit rounded-lg px-1.5 py-0.5 text-sm font-medium">
      {group}
    </p>
    {swappableMap[group].length === 0 ? (
      <p className="text-steel-50/50 pl-0.5 text-sm">
        No {group} found for swapping
      </p>
    ) : (
      <Swappables
        group={group}
        mappedSwappables={swappableMap[group]}
        setMappedSwappables={(s) => {
          setSwappableMap({ ...swappableMap, [group]: s });
        }}
      />
    )}
  </div>
);
