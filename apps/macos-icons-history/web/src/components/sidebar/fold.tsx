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
    const full = el.scrollHeight;
    const room = view
      ? Math.max(
          0,
          view.getBoundingClientRect().bottom - el.getBoundingClientRect().top
        )
      : full;
    const seen = Math.min(full, room + 16);
    el.getAnimations().forEach((x) => x.cancel());
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || seen === 0)
      return;
    el.animate(
      { height: open ? ["0px", `${seen}px`] : [`${seen}px`, "0px"] },
      { duration: open ? 220 : 200, easing: FOLD_EASE }
    );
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
