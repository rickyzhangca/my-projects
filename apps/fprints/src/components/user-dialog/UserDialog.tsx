import { useLocation, useNavigate, useParams } from "react-router";

import { BlueprintCard } from "@/components/blueprint-card";
import { Masonry } from "@/components/masonry";
import { ProfilePic } from "@/components/profile-pic";
import { useGetBlueprintsByUserId, useGetProfileByUserId } from "@/hooks";
import { useHead } from "@/lib/head";
import { useBearStore } from "@/store";
import { Dialog, DialogContent, DialogTitle } from "@/ui";

export const UserDialog = () => {
  const navigate = useNavigate();
  const { key } = useLocation();
  const { userId } = useParams();
  const columns = useBearStore((state) => state.columns);

  const { data: profile } = useGetProfileByUserId(userId ?? "");
  const { data: blueprints } = useGetBlueprintsByUserId(userId ?? "");

  // As the page is served (edge/user-page.ts).
  useHead({
    canonical: `https://fprints.xyz/user/${userId}`,
    ...(profile && {
      title: `${profile.handle}'s Factorio blueprints | Fprints`,
      meta: {
        description: `Factorio blueprints shared by ${profile.handle} on Fprints.`,
        "og:title": `${profile.handle}'s Factorio blueprints | Fprints`,
        "og:description": `Factorio blueprints shared by ${profile.handle} on Fprints.`,
        "og:type": "profile",
      },
    }),
  });

  return (
    <Dialog
      open={!!userId}
      onOpenChange={(open) => {
        if (!open) {
          // Opened by its address, there is no page of the site to go back to.
          if (key === "default") {
            navigate("/");
          } else {
            navigate(-1);
          }
        }
      }}
    >
      <DialogContent
        className="bg-steel-950 3xl:w-[calc(100vw-16rem)] flex w-[calc(100vw-3rem)] max-w-[1920px] flex-col gap-0 overflow-hidden rounded-3xl p-0 shadow-2xl md:h-[calc(100dvh-6rem)] xl:w-[calc(100vw-8rem)] 2xl:w-[calc(100vw-12rem)]"
        aria-labelledby="user-title"
      >
        {/* gives `DialogContent` requires a `DialogTitle` for the component to be accessible for screen reader users regardless */}
        <DialogTitle id="user-title" className="sr-only">
          {profile?.handle}
        </DialogTitle>
        <div className="scrollbar-track-steel-900 scrollbar-thumb-steel-500 flex h-full flex-col gap-6 overflow-y-auto p-6">
          <div className="flex items-center gap-3">
            <ProfilePic
              color={profile?.color}
              name={profile?.handle}
              size="lg"
            />
            <h1 className="text-steel-50 text-xl font-bold 2xl:text-2xl">
              {profile?.handle}
            </h1>
          </div>
          {/* One column less than the page, but a phone has only one. */}
          <Masonry columns={Math.max(1, columns - 1)}>
            {blueprints?.map((b) => (
              <BlueprintCard key={b.id} useAbsoluteUrl blueprint={b} />
            ))}
          </Masonry>
        </div>
      </DialogContent>
    </Dialog>
  );
};
