import { parseAsInteger, useQueryState } from "nuqs";
import { Outlet } from "react-router";

import { BlueprintCard, Paginate } from "@/components";
import { Masonry } from "@/components/masonry";
import { useGetAllBlueprints, useGetBlueprintCardsCount } from "@/hooks";
import { useBearStore } from "@/store";

export const AllTab = () => {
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
      <Outlet />
    </>
  );
};
