import { useSyncExternalStore } from "react";

import { wrapStationIndex } from "@/lib/moss/moss-project";
import { mossProjects } from "@/scenes/data/moss-projects";

/**
 * The stations' order in the dock, which a visitor can change by dragging.
 * Everything else names a project by its place in the catalogue, which never
 * changes; stepping, swiping and the digit keys go by this order.
 */
const STORAGE_KEY = "moss-dock-order";
const CATALOGUE = mossProjects.map((_, index) => index);

/** Saved ids as catalogue places; projects added since keep their own. */
export const readMossOrder = (saved: unknown): readonly number[] => {
  const ids: unknown[] = Array.isArray(saved) ? saved : [];
  const order = [
    ...new Set(ids.map((id) => mossProjects.findIndex((p) => p.id === id))),
  ].filter((index) => index >= 0);
  for (const index of CATALOGUE) {
    if (!order.includes(index)) {
      order.splice(index, 0, index);
    }
  }
  return order;
};

const load = () => {
  try {
    return readMossOrder(
      JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null")
    );
  } catch {
    return CATALOGUE;
  }
};

let current: readonly number[] | null = null;
const listeners = new Set<() => void>();

export const getMossOrder = (): readonly number[] => {
  current ??= load();
  return current;
};

/** Moves the icon at one place in the dock to another. */
export const moveMossStation = (from: number, to: number) => {
  if (from === to) {
    return;
  }
  const order = [...getMossOrder()];
  order.splice(to, 0, ...order.splice(from, 1));
  current = order;
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(order.map((index) => mossProjects[index].id))
    );
  } catch {
    // Without storage the order lasts for this visit.
  }
  for (const listener of listeners) {
    listener();
  }
};

/** The project `delta` places along the dock, or null past its ends. */
export const getMossNeighbour = (index: number, delta: number) =>
  getMossOrder()[getMossOrder().indexOf(index) + delta] ?? null;

/** The same, going round from the last to the first. */
export const stepMossStation = (index: number, delta: number): number => {
  const order = getMossOrder();
  return order[wrapStationIndex(order.indexOf(index) + delta, order.length)];
};

/** Which way the dock runs from one project to another: -1, 0 or 1. */
export const getMossDirection = (from: number, to: number): number =>
  Math.sign(getMossOrder().indexOf(to) - getMossOrder().indexOf(from));

/** Forgets the order in memory, to be read from storage again. */
export const forgetMossOrder = () => {
  current = null;
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useMossOrder = () =>
  useSyncExternalStore(subscribe, getMossOrder, () => CATALOGUE);
