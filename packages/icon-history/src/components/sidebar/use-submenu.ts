import { useCallback, useState } from "react";

/**
 * Which submenu of a scrolling menu is open, by name: `null` once the list has scrolled under it. A
 * submenu keeps beside its row, so it would be carried off with the row, out of the menu and off the
 * window; as in a Mac's own menus, scrolling closes it, and the pointer's next move opens the one it
 * is then on. `list` goes on an element inside the scrolling viewport.
 */
export function useSubmenu() {
  const [submenu, setSubmenu] = useState<string | null>();
  const list = useCallback((el: HTMLElement | null) => {
    const viewport = el?.closest("[data-slot=scroll-area-viewport]");
    if (!viewport) return;
    const close = () => setSubmenu((name) => (name ? null : name));
    viewport.addEventListener("scroll", close, { passive: true });
    return () => viewport.removeEventListener("scroll", close);
  }, []);
  /** One closing late leaves another, opened since, as it is. */
  const onOpenChange = (name: string, open: boolean) =>
    setSubmenu((now) => {
      if (open) return name;
      return now === name ? undefined : now;
    });
  return { submenu, onOpenChange, list };
}
