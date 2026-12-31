import { parseAsInteger, useQueryState } from "nuqs";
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

  return (
    <>
      <Masonry columns={columns}>
        {getAllBlueprints.data?.map((b) => (
          <BlueprintCard key={b.id} blueprint={b} />
        ))}
      </Masonry>
      <Paginate count={getBlueprintCardsCount.data ?? 0} />
    </>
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
