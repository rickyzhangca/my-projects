import { useLayoutEffect, useRef } from "react";

// A level that folds. Only what can be seen is animated: a section can be thousands of pixels
// tall, and animating its whole height would fill the visible list in the first frame of the
// curve (it looked as if opening did nothing). So it grows from nothing to the room left below its
// heading in the scroll view, or shrinks from there, 220 ms on a strong ease-out, and the rest,
// out of sight, is let go at once. Height is set by script; `inert` keeps a closed level out of
// reach.
const FOLD_EASE = "cubic-bezier(0.23, 1, 0.32, 1)";
export function Fold({
  open,
  label,
  className,
  children,
}: {
  open: boolean;
  label: string;
  className: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const was = useRef(open);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || was.current === open) return;
    was.current = open;
    const view = el.closest("[data-slot=scroll-area-viewport]");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.getAnimations({ subtree: true }).forEach((x) => x.cancel());
    // Measured as it was, open: closed, a shorter list may already have been scrolled back.
    el.style.height = "auto";
    const full = el.offsetHeight;
    const top = el.getBoundingClientRect().top;
    const box = view?.getBoundingClientRect();
    const heading = el.previousElementSibling?.clientHeight ?? 0;
    // How much of it is scrolled away under its heading, which sticks to the top.
    const above = box ? Math.max(0, box.top + heading - top) : 0;
    const from = view?.scrollTop ?? 0;
    el.style.height = "";
    const room = box ? Math.max(0, box.bottom - top - above) : full;
    const seen = Math.min(full - above, room + 16);
    if (!reduced && seen > 0) {
      const timing = { duration: open ? 220 : 200, easing: FOLD_EASE };
      el.animate(
        { height: open ? ["0px", `${seen}px`] : [`${seen}px`, "0px"] },
        timing
      );
      // The rows in sight stay where they are while it shuts over them.
      if (!open && above > 0)
        el.firstElementChild?.animate(
          { translate: [`0 ${-above}px`, `0 ${-above}px`] },
          timing
        );
    }
    // Shut, its heading stays at the top, with the next section right under it.
    if (view && !open && above > 0) view.scrollTop = from - above;
  }, [open]);
  return (
    <div
      ref={ref}
      inert={!open}
      className={`overflow-hidden ${open ? "" : "h-0"}`}
    >
      <ul role="group" aria-label={label} className={className}>
        {children}
      </ul>
    </div>
  );
}
