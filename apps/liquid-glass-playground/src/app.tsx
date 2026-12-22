import { useLayoutEffect } from "react";

import { Backdrop } from "@/backdrops/backdrop";
import type { Values } from "@/lab/controls";
import { useLab } from "@/lab/state";
import { Panel } from "@/panel/panel";
import { sceneOf } from "@/scenes";
import type { Scene } from "@/scenes/types";

const NONE: Values = {};

const Shown = ({
  scene,
  values,
  label,
}: {
  scene: Scene;
  values: Values;
  label?: string;
}) => (
  <div className="flex flex-col items-center justify-center gap-6 [&>*]:pointer-events-auto">
    <scene.Component key={scene.id} values={values} />
    {label !== undefined && (
      <span
        data-glass-skip=""
        className="rounded-full bg-neutral-900 px-3 py-1 text-xs font-medium text-white lg:absolute lg:bottom-6 dark:bg-white dark:text-neutral-900"
      >
        {label}
      </span>
    )}
  </div>
);

export const App = () => {
  const { scene: id, backdrop, dark, compare, panel, values } = useLab();
  const scene = sceneOf(id);
  useLayoutEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);
  return (
    <>
      <main
        className={panel ? "lg:pe-80" : ""}
        // (The glass takes its picture anew over another page.)
        key={backdrop}
      >
        <Backdrop name={backdrop} />
      </main>
      <div
        data-stage=""
        className={`pointer-events-none fixed inset-0 grid ${compare ? "grid-rows-2 lg:grid-cols-2 lg:grid-rows-1" : ""} ${panel ? "max-lg:bottom-28 lg:right-80" : ""}`}
      >
        {compare && (
          <Shown scene={scene} values={NONE} label="Package defaults" />
        )}
        <Shown
          scene={scene}
          values={values}
          label={compare ? "Yours" : undefined}
        />
      </div>
      {panel && <Panel />}
    </>
  );
};
