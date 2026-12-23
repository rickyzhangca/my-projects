import { useEffect, useState } from "react";

import type { Icon } from "@/lib/catalog";

/** A style's layers: one picture (`src`) with `count` of them side by side, back to front. */
export type Layers = { src: string; count: number };
type File = Record<string, Record<string, [string, number]>>; // by the name of the icon's picture

const BASE = import.meta.env.BASE_URL;
// These two are a shade off another style, and come apart into its layers.
const SAME: Record<string, string> = {
  "light-v4": "light",
  "dark-v4": "dark-v1",
};

let file: Promise<File> | undefined;
const load = () => {
  file ??= fetch(`${BASE}data/layers.json`)
    .then((r) => (r.ok ? (r.json() as Promise<File>) : {}))
    .catch(() => {
      file = undefined; // offline just now: ask again at the next card
      return {};
    });
  return file;
};

const find = async (icon: Icon, style: string) => {
  const name = icon.thumb.replace(/^.*\/|\.webp$/g, "");
  const found = (await load())[name]?.[SAME[style] ?? style];
  if (!found || found[1] < 2) return;
  const src = `${BASE}layers/${found[0]}.webp`;
  // Ready to draw before anything moves, so the layers never part as blanks.
  const image = new Image();
  image.src = src;
  await image.decode();
  return { src, count: found[1] };
};

/** An Icon Composer icon's layers in a style, once they are ready to show. */
export function useLayers(icon: Icon, style: string): Layers | undefined {
  const [ready, setReady] = useState<{ of: string; layers?: Layers }>();
  const of = `${icon.thumb} ${style}`;
  useEffect(() => {
    let live = true;
    find(icon, style)
      .then((layers) => live && setReady({ of, layers }))
      .catch(() => live && setReady({ of })); // the picture did not load: the icon stays whole
    return () => {
      live = false;
    };
  }, [icon, style, of]);
  return ready?.of === of ? ready.layers : undefined;
}
