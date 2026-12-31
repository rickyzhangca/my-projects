import { parseAsInteger, useQueryState } from "nuqs";
import { useState } from "react";
import { useLocation, useOutlet } from "react-router";

import { BlueprintCard, Paginate } from "@/components";
import { Masonry } from "@/components/masonry";
import { useGetAllBlueprints, useGetBlueprintCardsCount } from "@/hooks";
import { useBearStore } from "@/store";

const AllBlueprints = () => {
  const [page] = useQueryState("page", parseAsInteger.withDefault(1));
  const getAllBlueprints = useGetAllBlueprints(page);
  const getBlueprintCardsCount = useGetBlueprintCardsCount();
  const columns = useBearStore((state) => state.columns);
  const blueprints = getAllBlueprints.data;

  // The window opens on the first two rows. The images are large and their host
  // sends them all at once, so the rest wait until these are in.
  const opening = blueprints?.slice(0, columns * 2) ?? [];
  const awaited = opening.filter((b) => b.image_url).length;
  const [settled, setSettled] = useState(0);
  const countSettledImage = () => {
    setSettled((count) => count + 1);
  };

  return (
    // Until the cards arrive, the footer waits below the window: in view, it would jump.
    <div className={blueprints ? undefined : "min-h-dvh"}>
      <Masonry columns={columns}>
        {blueprints?.map((b, index) => (
          <BlueprintCard
            key={b.id}
            blueprint={b}
            isImageHeld={index >= opening.length && settled < awaited}
            onImageSettled={
              index < opening.length ? countSettledImage : undefined
            }
          />
        ))}
      </Masonry>
      {blueprints && <Paginate count={getBlueprintCardsCount.data ?? 0} />}
    </div>
  );
};

/**
 * The home page, under the blueprint or user opened from it. One opened by its
 * own address has the page to itself: over the home page's blueprints, Google
 * took every blueprint for a copy of the home page.
 */
export const AllTab = () => {
  const outlet = useOutlet();
  const { key } = useLocation();
  // The router's key for the address the site was opened at.
  const isAlone = outlet !== null && key === "default";

  return (
    <>
      {!isAlone && <AllBlueprints />}
      {outlet}
    </>
  );
};
