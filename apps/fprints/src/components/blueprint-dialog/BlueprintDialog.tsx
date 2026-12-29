import { useMeasure } from "@uidotdev/usehooks";
import { Link2Icon, RadiationIcon, XIcon } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router";

import { Background, BlueprintGlance, EditBlueprintButton } from "@/components";
import {
  By,
  Collected,
  Controls,
  Created,
  GameVersion,
  Helmet,
  Tags,
  Updated,
} from "@/components/blueprint-dialog/subcomponents";
import { FpsrFitPreview } from "@/components/blueprint-dialog/subcomponents/fpsr-fit-preview";
import {
  useDeleteBlueprint,
  useGetBlueprint,
  useParseBlueprintString,
  useRPCCopy,
} from "@/hooks";
import { isFpsrTagged, parseFpsrBackground } from "@/lib/fpsr";
import { useBearStore } from "@/store";
import {
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/ui";
import { tw } from "@/utils";

import { Comments } from "./subcomponents/comments";
import { Copied } from "./subcomponents/copied";
import { Description } from "./subcomponents/description";
import { Remix } from "./subcomponents/remix";

export const BlueprintDialog = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const session = useBearStore((state) => state.session);
  const { blueprintId } = useParams();
  const { data: blueprint, isSuccess } = useGetBlueprint(blueprintId ?? "");
  const parseBlueprintString = useParseBlueprintString();
  const [isEditing, setIsEditing] = useState(false);
  const deleteBlueprint = useDeleteBlueprint();
  const rpcCopy = useRPCCopy();
  const [previewRef, { width: measuredPreviewWidth }] = useMeasure();
  const [fpsrPreviewWidth, setFpsrPreviewWidth] = useState<number | null>(null);
  const useFpsr = isFpsrTagged(blueprint?.meta);
  const previewWidth = useFpsr ? fpsrPreviewWidth : measuredPreviewWidth;
  const fpsrBackground = useMemo(
    () => parseFpsrBackground(blueprint?.fpsr_background),
    [blueprint?.fpsr_background]
  );
  const onFpsrPreviewWidth = useCallback((width: number | null) => {
    setFpsrPreviewWidth((prev) => (prev === width ? prev : width));
  }, []);

  useEffect(() => {
    if (blueprint?.blueprint_string && !parseBlueprintString.data) {
      parseBlueprintString.mutate(blueprint.blueprint_string);
    }
  }, [blueprint?.id]);

  const handleDelete = async () => {
    if (!blueprintId) {
      return;
    }
    try {
      await deleteBlueprint.mutateAsync(blueprintId);
      handleClose();
    } catch (error) {
      console.error("Error deleting blueprint:", error);
    }
  };

  const handleClose = () => {
    const parentPath = location.pathname.split("/blueprint/")[0];
    navigate({
      pathname: parentPath || "/",
      search: location.search,
    });
  };

  if (isSuccess && !blueprint) {
    navigate("/");
    return null;
  }

  if (!blueprint || !blueprintId) {
    return null;
  }

  return (
    <Dialog
      open={!!blueprintId}
      onOpenChange={(open) => {
        if (!open) {
          handleClose();
        }
      }}
    >
      <Helmet blueprint={blueprint} />
      <DialogContent
        className={tw(
          "bg-steel-950 3xl:w-[calc(100vw-16rem)] flex h-dvh max-h-dvh w-screen max-w-[1920px] flex-col gap-0 overflow-hidden rounded-none p-0 shadow-2xl sm:h-[calc(100dvh-2rem)] sm:max-h-[calc(100dvh-4rem)] sm:w-[calc(100vw-2rem)] sm:rounded-xl md:h-[calc(100dvh-6rem)] md:rounded-3xl xl:w-[calc(100vw-8rem)] 2xl:w-[calc(100vw-12rem)]",
          isEditing && "hidden"
        )}
        aria-labelledby="blueprint-title"
      >
        {/* gives `DialogContent` requires a `DialogTitle` for the component to be accessible for screen reader users regardless */}
        <DialogTitle id="blueprint-title" className="sr-only">
          {blueprint.title}
        </DialogTitle>
        <div className="scrollbar scrollbar-track-steel-900 scrollbar-thumb-steel-500 flex h-full flex-col overflow-auto md:flex-row md:overflow-hidden">
          <div className="relative flex h-[50vh] min-h-[50vh] w-full items-center justify-center bg-gray-950 md:h-full md:min-h-0">
            <button
              onClick={handleClose}
              className="text-steel-300 hover:text-steel-50 absolute top-2 left-2 z-10 flex items-center gap-2 rounded-2xl bg-black/50 p-3 pr-4 transition-colors duration-75 hover:bg-black/60"
            >
              <XIcon
                className="size-7 shrink-0"
                absoluteStrokeWidth
                strokeWidth={1.5}
              />
              <div className="text-sm font-bold">ESC</div>
            </button>
            {!useFpsr &&
              blueprint.background &&
              blueprint.image_original_width &&
              previewWidth && (
                <Background
                  background={blueprint.background}
                  imageWidth={blueprint.image_original_width}
                  previewWidth={previewWidth}
                />
              )}
            {useFpsr && blueprint.blueprint_string ? (
              <FpsrFitPreview
                blueprintString={blueprint.blueprint_string}
                meta={blueprint.meta}
                imageUrl={blueprint.image_url}
                title={blueprint.title ?? ""}
                background={fpsrBackground}
                onPreviewWidth={onFpsrPreviewWidth}
              />
            ) : (
              <img
                ref={previewRef}
                src={blueprint.image_url ?? ""}
                alt={`Blueprint preview: ${blueprint.title}`}
                className="relative max-h-full max-w-full object-contain"
                loading="eager"
              />
            )}
          </div>
          <article className="flex min-w-[320px] flex-col md:max-w-[50%] md:min-w-[360px] lg:max-w-[40%] xl:min-w-[480px]">
            <div className="scrollbar scrollbar-track-steel-950 scrollbar-thumb-steel-500 flex flex-1 flex-col items-start gap-6 overflow-hidden p-6 md:overflow-auto lg:px-8 lg:pt-8">
              <h2 className="group text-steel-50 relative text-2xl font-bold 2xl:text-2xl">
                {blueprint.title}
                <button
                  className="text-steel-300 hover:text-steel-50 active:text-steel-300 absolute top-0 -left-7 hidden p-1.5 transition-colors duration-75 group-hover:block lg:-left-8"
                  onClick={() => {
                    navigator.clipboard.writeText(
                      `https://fprints.xyz/blueprint/${blueprintId}`
                    );
                  }}
                >
                  <Link2Icon
                    className="size-5"
                    absoluteStrokeWidth
                    strokeWidth={1.5}
                  />
                </button>
              </h2>
              <div className="prose prose-invert w-full max-w-full">
                {blueprint.description && (
                  <Description description={blueprint.description} />
                )}
              </div>
              {parseBlueprintString.data && (
                <section
                  className="flex w-full flex-col gap-2"
                  aria-label="Components"
                >
                  <h2 className="text-steel-300 font-medium">Components</h2>
                  <BlueprintGlance
                    blueprintData={parseBlueprintString.data}
                    onCopy={() => {
                      rpcCopy.mutate({ blueprintId: blueprint.id ?? "" });
                    }}
                  />
                </section>
              )}
              {parseBlueprintString.isPending && (
                <div className="text-steel-500 flex w-full items-center justify-center px-2 py-4">
                  Loading...
                </div>
              )}
              {blueprint.remixed_from_url && (
                <section
                  className="flex w-full flex-col gap-2"
                  aria-label="Blueprint remixed from"
                >
                  <h2 className="text-steel-300 font-medium">Remixed from</h2>
                  <Remix
                    title={blueprint.remixed_from_title}
                    url={blueprint.remixed_from_url}
                  />
                </section>
              )}
              <section
                className="flex flex-col gap-2"
                aria-label="Blueprint tags"
              >
                <h2 className="text-steel-300 font-medium">Tags</h2>
                <Tags tags={blueprint.tags} />
              </section>
              {blueprint.user_id === session?.user?.id && (
                <div className="flex w-full items-center gap-2">
                  <EditBlueprintButton
                    open={isEditing}
                    onOpenChange={setIsEditing}
                    blueprintData={blueprint}
                  />
                  <DropdownMenu>
                    <DropdownMenuTrigger variant="headless">
                      <Button
                        variant="secondary"
                        onClick={() => {
                          setIsEditing(true);
                        }}
                      >
                        <RadiationIcon
                          size={16}
                          absoluteStrokeWidth
                          strokeWidth={1.5}
                        />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="bg-steel-900">
                      <DropdownMenuItem
                        className="focus:text-steel-950 text-red-500 focus:bg-red-500"
                        onSelect={handleDelete}
                        data-umami-event="delete-blueprint"
                      >
                        <RadiationIcon
                          size={16}
                          absoluteStrokeWidth
                          strokeWidth={1.5}
                        />
                        Confirm delete this blueprint
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              )}
              {deleteBlueprint.isError && (
                <p role="alert" className="text-sm font-medium text-red-500">
                  The blueprint could not be deleted. Please try again.
                </p>
              )}
              <footer className="flex flex-col items-start gap-1">
                <GameVersion game_version={blueprint.game_version} />
                <Created created_at={blueprint.created_at} />
                {blueprint.updated_at !== blueprint.created_at && (
                  <Updated updated_at={blueprint.updated_at} />
                )}
                <Collected collection_count={blueprint.collection_count} />
                <Copied copy_count={blueprint.copy_count} />
                <By
                  user_handle={blueprint.user_handle}
                  user_id={blueprint.user_id}
                />
              </footer>
              <Comments blueprintId={blueprintId} />
            </div>
            <div className="hidden lg:block">
              <Controls blueprint={blueprint} />
            </div>
          </article>
        </div>
        <div className="block lg:hidden">
          <Controls blueprint={blueprint} />
        </div>
      </DialogContent>
    </Dialog>
  );
};
