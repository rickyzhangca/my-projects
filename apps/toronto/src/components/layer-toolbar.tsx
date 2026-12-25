import {
  CheckerboardIcon,
  TrainRegionalIcon,
  TrainSimpleIcon,
  TramIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { addBoundaries } from "@/lib/boundaries";
import type { Viewer } from "@/lib/map-coords";
import type { TileIndex } from "@/lib/tile-index";
import { Transit } from "@/lib/transit";
import type { TransitMode } from "@/lib/transit";

const MODES: { mode: TransitMode; label: string; icon: Icon }[] = [
  { mode: "subway", label: "Subway and LRT", icon: TrainSimpleIcon },
  { mode: "streetcar", label: "Streetcar", icon: TramIcon },
  { mode: "regional", label: "GO and UP trains", icon: TrainRegionalIcon },
];

interface Props {
  viewer: Viewer;
  index: TileIndex;
}

interface ButtonProps {
  label: string;
  icon: Icon;
  pressed: boolean;
  onClick: () => void;
}

const LayerButton = ({ label, icon: Icon, pressed, onClick }: ButtonProps) => (
  <button
    type="button"
    aria-label={label}
    aria-pressed={pressed}
    title={label}
    onClick={onClick}
    className="relative flex h-[1.5em] w-[2.25em] items-center justify-center rounded-sm transition-colors outline-none after:absolute after:-inset-1 hover:text-white focus-visible:ring-1 focus-visible:ring-white/70 aria-pressed:bg-white/20 aria-pressed:text-white"
  >
    <Icon size="1.36em" weight={pressed ? "fill" : "regular"} aria-hidden />
  </button>
);

export const LayerToolbar = ({ viewer, index }: Props) => {
  const [on, setOn] = useState<Record<TransitMode, boolean>>({
    subway: false,
    streetcar: false,
    regional: false,
  });
  const [boundaries, setBoundaries] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let remove: (() => void) | undefined;
    const add = async () => {
      let cleanup: () => void;
      try {
        cleanup = await addBoundaries(viewer, index, signal);
      } catch (error) {
        if (signal.aborted) {
          return;
        }
        console.error("Couldn't load municipal boundaries", error);
        toast.error("Couldn't load municipal boundaries");
        setBoundaries(false);
        return;
      }
      if (signal.aborted) {
        cleanup();
      } else {
        remove = cleanup;
      }
    };
    if (boundaries) {
      void add();
    }
    return () => {
      controller.abort();
      remove?.();
    };
  }, [boundaries, viewer, index]);

  const failed = useCallback((mode: TransitMode) => {
    setOn((o) => ({ ...o, [mode]: false }));
    const label = MODES.find((m) => m.mode === mode)?.label ?? mode;
    toast.error(`Couldn't load the map layer: ${label}`);
  }, []);

  const showing = Object.values(on).some(Boolean);

  // One layer for all modes, made the first time one is turned on.
  const transit = useRef<Transit | null>(null);
  useEffect(
    () => () => {
      transit.current?.destroy();
      transit.current = null;
    },
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- a new viewer or index needs a new layer
    [viewer, index]
  );
  useEffect(() => {
    if (!showing && !transit.current) {
      return;
    }
    transit.current ??= new Transit(viewer, index, failed);
    transit.current.show(on);
  }, [on, showing, viewer, index, failed]);

  return (
    <div
      role="toolbar"
      aria-label="Map layers"
      className="map-control-surface flex gap-0.5 px-1 py-1 text-[11px] text-white/60"
    >
      {MODES.map(({ mode, label, icon: Icon }) => (
        <LayerButton
          key={mode}
          label={label}
          icon={Icon}
          pressed={on[mode]}
          onClick={() => {
            setOn((o) => ({ ...o, [mode]: !o[mode] }));
          }}
        />
      ))}
      <LayerButton
        label="Municipal boundaries"
        icon={CheckerboardIcon}
        pressed={boundaries}
        onClick={() => {
          setBoundaries((shown) => !shown);
        }}
      />
    </div>
  );
};
