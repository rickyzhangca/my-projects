import { DevToLogoIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";

import { DevLegend } from "@/components/dev-legend";
import { DevSources } from "@/components/dev-sources";
import { ToggleRow } from "@/components/dev-toggle-row";
import { MapPopover } from "@/components/map-popover";
import { loadDevRegistry, loadDevSources } from "@/lib/dev-registry";
import type { DevSource, ParsedRegistry } from "@/lib/dev-registry";
import type { Viewer } from "@/lib/map-coords";
import type { TileIndex } from "@/lib/tile-index";
import { addTilePicker } from "@/lib/tile-picker";
import { addProvenanceOverlay } from "@/lib/tile-provenance-overlay";

const HOVER_KEY = "tiny-toronto:dev-hover";
const OVERLAY_KEY = "tiny-toronto:dev-overlay";

const readFlag = (key: string): boolean => {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
};

const writeFlag = (key: string, on: boolean) => {
  try {
    localStorage.setItem(key, on ? "1" : "0");
  } catch {
    // Ignore storage errors
  }
};

interface Props {
  viewer: Viewer;
  index: TileIndex;
  dataBase: string;
  onDataBaseChange: (base: string) => void;
}

export const DevToolbar = ({
  viewer,
  index,
  dataBase,
  onDataBaseChange,
}: Props) => {
  const [open, setOpen] = useState(false);
  const [sources, setSources] = useState<DevSource[]>([]);
  const [registry, setRegistry] = useState<ParsedRegistry | null>(null);
  const [hoverOn, setHoverOn] = useState(() => readFlag(HOVER_KEY));
  const [overlayOn, setOverlayOn] = useState(() => readFlag(OVERLAY_KEY));

  const isNorth = index.meta.frame === "north";

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const res = await loadDevSources();
        if (alive) {
          setSources(res.sources);
        }
      } catch {
        // (The list stays empty.)
      }
    };
    void load();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const res = await loadDevRegistry();
      if (alive) {
        setRegistry(res);
      }
    };
    if ((open || hoverOn || overlayOn) && !registry) {
      void load();
    }
    return () => {
      alive = false;
    };
  }, [open, hoverOn, overlayOn, registry]);

  useEffect(() => {
    const remove =
      hoverOn && isNorth ? addTilePicker(viewer, index, registry) : undefined;
    return () => {
      remove?.();
    };
  }, [hoverOn, isNorth, viewer, index, registry]);

  useEffect(() => {
    const remove =
      overlayOn && isNorth && registry
        ? addProvenanceOverlay(viewer, index, registry)
        : undefined;
    return () => {
      remove?.();
    };
  }, [overlayOn, isNorth, viewer, index, registry]);

  const toggleHover = (next: boolean) => {
    setHoverOn(next);
    writeFlag(HOVER_KEY, next);
  };

  const toggleOverlay = (next: boolean) => {
    setOverlayOn(next);
    writeFlag(OVERLAY_KEY, next);
  };

  const active = open || hoverOn || overlayOn;
  const icon = (
    <DevToLogoIcon
      size="1.36em"
      weight={active ? "fill" : "regular"}
      aria-hidden
    />
  );

  return (
    <div
      role="toolbar"
      aria-label="Developer tools"
      className="map-control-surface-dev flex gap-0.5 px-1 py-1 text-[11px] text-white/80"
    >
      <MapPopover
        label="Developer tools"
        align="end"
        onOpenChange={setOpen}
        triggerClassName="relative flex h-[1.5em] w-[2.25em] items-center justify-center rounded-sm transition-colors outline-none after:absolute after:-inset-1 hover:text-white focus-visible:ring-1 focus-visible:ring-white/70 data-popup-open:bg-white/20 data-popup-open:text-white"
        popupClassName="map-control-surface-dev-popover w-72 px-2.5 py-2.5 text-xs text-white/90 shadow-lg outline-none"
        trigger={() => icon}
      >
        <h2 className="mb-2 flex items-center justify-between px-1 text-xs font-semibold tracking-wide text-white">
          <span>Dev Tools</span>
          <span className="font-mono text-[10px] font-normal text-red-200/80">
            {index.meta.build.slice(0, 8)} · L{index.meta.levels}
          </span>
        </h2>

        <DevSources
          sources={sources}
          dataBase={dataBase}
          onDataBaseChange={onDataBaseChange}
        />

        <div className="my-2 h-px bg-white/15" />

        <div className="space-y-1">
          <div className="px-1 text-[10px] font-medium tracking-wider text-red-200/75 uppercase">
            Overlays
          </div>
          <ToggleRow
            label="Tile hover inspector"
            hint={
              isNorth
                ? "Highlight tile ID, batch & created time"
                : "Available on true-north map only"
            }
            checked={hoverOn && isNorth}
            disabled={!isNorth}
            onChange={toggleHover}
          />
          <ToggleRow
            label="Generation method overlay"
            hint={
              isNorth
                ? "Color-code tiles by model & seam patches"
                : "Available on true-north map only"
            }
            checked={overlayOn && isNorth}
            disabled={!isNorth}
            onChange={toggleOverlay}
          />
        </div>

        {overlayOn && isNorth && <DevLegend registry={registry} />}
      </MapPopover>
    </div>
  );
};
