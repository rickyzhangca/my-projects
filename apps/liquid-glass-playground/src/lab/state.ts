// What the playground shows, all of it in the address: a link, a reload or a test opens the same.
import { useSyncExternalStore } from "react";

import { realClearTimeout, realTimeout } from "@/clock/real";
import { parse } from "@/lab/controls";
import type { Value, Values } from "@/lab/controls";
import { sceneOf } from "@/scenes";
import { BACKDROPS } from "@/scenes/types";
import type { Backdrop } from "@/scenes/types";

export interface LabState {
  scene: string;
  backdrop: Backdrop;
  dark: boolean;
  /** The package's defaults beside what is set. */
  compare: boolean;
  /** The panel; off for a test. */
  panel: boolean;
  values: Values;
}

const read = (search: string): LabState => {
  const asked = new URLSearchParams(search);
  const scene = sceneOf(asked.get("scene"));
  const values: Record<string, Value> = {};
  for (const { path, field } of scene.groups.flatMap((g) => g.controls)) {
    const text = asked.get(`v.${path}`);
    const value = text === null ? undefined : parse(field, text);
    if (value !== undefined) {
      values[path] = value;
    }
  }
  return {
    scene: scene.id,
    backdrop:
      BACKDROPS.find((name) => name === asked.get("backdrop")) ??
      scene.backdrop,
    dark: asked.get("theme") === "dark",
    compare: asked.get("compare") === "on",
    panel: asked.get("panel") !== "off",
    values,
  };
};

export const write = (state: LabState, now = location.search): string => {
  const next = new URLSearchParams({
    scene: state.scene,
    backdrop: state.backdrop,
  });
  if (state.dark) {
    next.set("theme", "dark");
  }
  if (state.compare) {
    next.set("compare", "on");
  }
  if (!state.panel) {
    next.set("panel", "off");
  }
  for (const kept of ["clock", "webgl"]) {
    const value = new URLSearchParams(now).get(kept);
    if (value !== null) {
      next.set(kept, value);
    }
  }
  for (const [path, value] of Object.entries(state.values)) {
    next.set(`v.${path}`, String(value));
  }
  return `?${next}`;
};

let state = read(location.search);
let writing = 0;
const listeners = new Set<() => void>();

export const setLab = (change: Partial<LabState>) => {
  state = { ...state, ...change };
  // (Safari refuses more than a hundred of these in half a minute, which a slider would ask for.)
  realClearTimeout(writing);
  writing = realTimeout(() => {
    history.replaceState(null, "", write(state));
  }, 200);
  for (const listener of listeners) {
    listener();
  }
};

export const showScene = (id: string) => {
  const scene = sceneOf(id);
  setLab({ scene: scene.id, backdrop: scene.backdrop, values: {} });
};

/** Sets a value; undefined gives it back to the package. */
export const setValue = (path: string, value: Value | undefined) => {
  const { [path]: _, ...rest } = state.values;
  setLab({ values: value === undefined ? rest : { ...rest, [path]: value } });
};

export const labState = () => state;

export const useLab = (): LabState =>
  useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, labState);
