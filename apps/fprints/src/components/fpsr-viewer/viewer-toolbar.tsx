import { Minus, Plus, RotateCcw } from "lucide-react";

import { Button } from "@/ui";

export const ViewerToolbar = ({
  zoom,
  onZoomOut,
  onZoomIn,
  onReset,
}: {
  zoom: number;
  onZoomOut: () => void;
  onZoomIn: () => void;
  onReset: () => void;
}) => (
  <div
    data-no-pan
    className="pointer-events-auto absolute bottom-3 left-3 z-10 flex items-center overflow-hidden rounded-lg bg-black/50 shadow-sm backdrop-blur-sm"
  >
    <Button
      type="button"
      variant="headless"
      className="text-steel-200 hover:text-steel-50 flex h-9 w-9 items-center justify-center hover:bg-white/10"
      onClick={onZoomOut}
      aria-label="Zoom out"
    >
      <Minus className="size-4" />
    </Button>
    <div className="text-steel-200 min-w-10 border-x border-white/10 px-2 text-center text-xs tabular-nums">
      {(zoom * 100).toFixed(0)}%
    </div>
    <Button
      type="button"
      variant="headless"
      className="text-steel-200 hover:text-steel-50 flex h-9 w-9 items-center justify-center hover:bg-white/10"
      onClick={onZoomIn}
      aria-label="Zoom in"
    >
      <Plus className="size-4" />
    </Button>
    <Button
      type="button"
      variant="headless"
      className="text-steel-200 hover:text-steel-50 flex h-9 w-9 items-center justify-center hover:bg-white/10"
      onClick={onReset}
      aria-label="Reset view"
    >
      <RotateCcw className="size-4" />
    </Button>
  </div>
);
