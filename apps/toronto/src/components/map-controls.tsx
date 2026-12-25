import { lazy, Suspense } from "react";

import { LayerToolbar } from "@/components/layer-toolbar";
import { Toaster } from "@/components/ui/sonner";
import type { Viewer } from "@/lib/map-coords";
import type { TileIndex } from "@/lib/tile-index";

const DevToolbar = import.meta.env.DEV
  ? lazy(
      async () =>
        await import("@/components/dev-toolbar").then((m) => ({
          default: m.DevToolbar,
        }))
    )
  : null;

interface Props {
  viewer: Viewer;
  index: TileIndex;
  dataBase?: string;
  onDataBaseChange?: (base: string) => void;
}

export const MapControls = ({
  viewer,
  index,
  dataBase,
  onDataBaseChange,
}: Props) => (
  <>
    <div className="absolute right-[max(0.5rem,env(safe-area-inset-right))] bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-10 flex items-end gap-1.5">
      <LayerToolbar viewer={viewer} index={index} />
      {DevToolbar &&
        dataBase !== undefined &&
        dataBase !== "" &&
        onDataBaseChange && (
          <Suspense>
            <DevToolbar
              viewer={viewer}
              index={index}
              dataBase={dataBase}
              onDataBaseChange={onDataBaseChange}
            />
          </Suspense>
        )}
    </div>
    <Toaster position="bottom-center" />
  </>
);
