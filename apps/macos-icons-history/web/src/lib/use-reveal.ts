import { type RefObject, useEffect, useEffectEvent, useRef } from "react";

import { scrollToOption } from "@/lib/navigation";

// Where the sidebar's list is scrolled to by itself: to the chosen app on load and when the address
// changes (`reveal`), and to its top when it lists another release. The app is read when that
// happens, not watched: a click in the sidebar leaves the list where it is.
export function useReveal({
  app,
  listRef,
  ready,
  release,
  reveal,
}: {
  app: string; // its id, or "" on a release's page
  listRef: RefObject<HTMLDivElement | null>;
  ready: boolean;
  release: string;
  reveal: number;
}) {
  const listed = useRef(release);
  const show = useEffectEvent(() => {
    // A release chosen changes the address too: the new list's top is what to show then.
    if (listed.current !== release) {
      listed.current = release;
      listRef.current?.scrollTo({ top: 0 });
    } else if (app) scrollToOption(listRef.current, app, "center");
  });
  useEffect(() => {
    if (!ready) return;
    const f = requestAnimationFrame(show);
    return () => cancelAnimationFrame(f);
  }, [ready, release, reveal]);
}
