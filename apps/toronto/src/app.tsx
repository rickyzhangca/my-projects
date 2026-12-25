import { lazy, Suspense, useEffect, useState } from "react";

import { MapView } from "@/components/map-view";
import { Optional } from "@/components/optional";
import {
  DEFAULT_DATA_BASE,
  forgetDataBase,
  initialDataBase,
  storeDataBase,
} from "@/lib/data-base";
import type { Viewer } from "@/lib/map-coords";
import { TileIndex } from "@/lib/tile-index";

// The controls aren't needed for the first paint of the map.
const MapControls = lazy(
  async () =>
    await import("@/components/map-controls").then((m) => ({
      default: m.MapControls,
    }))
);
const MapAttribution = lazy(
  async () =>
    await import("@/components/map-attribution").then((m) => ({
      default: m.MapAttribution,
    }))
);

const INITIAL_BASE = initialDataBase();
// Loading starts as this code runs, not after the first render.
const initialIndexLoad = TileIndex.load(INITIAL_BASE);

type State =
  | { status: "loading" }
  | { status: "ready"; index: TileIndex }
  | { status: "error"; message: string };

export default function App() {
  const [dataBase, setDataBase] = useState(INITIAL_BASE);
  const [state, setState] = useState<State>({ status: "loading" });
  const [viewer, setViewer] = useState<Viewer | null>(null);

  useEffect(() => {
    let live = true;
    const req =
      dataBase === INITIAL_BASE ? initialIndexLoad : TileIndex.load(dataBase);
    const settle = async () => {
      let index: TileIndex;
      try {
        index = await req;
      } catch (error) {
        if (!live) {
          return;
        }
        if (import.meta.env.DEV && dataBase !== DEFAULT_DATA_BASE) {
          forgetDataBase();
          setState({ status: "loading" });
          setDataBase(DEFAULT_DATA_BASE);
          return;
        }
        setState({
          status: "error",
          message: error instanceof Error ? error.message : String(error),
        });
        return;
      }
      if (live) {
        setState({ status: "ready", index });
      }
    };
    void settle();
    return () => {
      live = false;
    };
  }, [dataBase]);

  const handleDataBaseChange = (nextBase: string) => {
    if (nextBase === dataBase) {
      return;
    }
    storeDataBase(nextBase);
    setViewer(null);
    setState({ status: "loading" });
    setDataBase(nextBase);
  };

  return (
    <main className="bg-map text-foreground fixed inset-0 overflow-hidden">
      <h1 className="sr-only">Tiny Toronto</h1>
      {state.status === "ready" && (
        <>
          <MapView
            key={`${state.index.base}:${state.index.meta.build}`}
            index={state.index}
            onViewer={setViewer}
            basemap
          />
          {viewer && (
            <Optional>
              <Suspense>
                <MapControls
                  viewer={viewer}
                  index={state.index}
                  dataBase={dataBase}
                  onDataBaseChange={handleDataBaseChange}
                />
              </Suspense>
            </Optional>
          )}
        </>
      )}
      {state.status === "loading" && (
        // (Not shown: it would only flash by.)
        <p className="sr-only">Loading map…</p>
      )}
      {state.status === "error" && (
        <div
          role="alert"
          className="absolute inset-0 grid place-items-center p-6 text-center text-sm"
        >
          <div>
            <p className="font-medium">The map couldn&apos;t load.</p>
            <p className="text-muted-foreground mt-1">{state.message}</p>
          </div>
        </div>
      )}
      <Optional>
        <Suspense>
          <MapAttribution />
        </Suspense>
      </Optional>
    </main>
  );
}
