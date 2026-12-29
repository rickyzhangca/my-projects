import { Outlet } from "react-router";

import { BlueprintCard } from "@/components";
import { Masonry } from "@/components/masonry";
import { useGetLikedBlueprints } from "@/hooks";
import { useHead } from "@/lib/head";
import { useBearStore } from "@/store";

export const LikedTab = () => {
  useHead({ title: "Liked" });
  const getLikedBlueprints = useGetLikedBlueprints(true);
  const columns = useBearStore((state) => state.columns);

  return (
    <>
      <Masonry columns={columns}>
        {getLikedBlueprints.data?.map((b) => (
          <BlueprintCard key={b.id} blueprint={b} />
        ))}
      </Masonry>
      <Outlet />
    </>
  );
};
