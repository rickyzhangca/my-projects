import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { ReactNode, ToggleEvent } from "react";

interface Props {
  label: string;
  align: "start" | "end";
  triggerClassName: string;
  popupClassName: string;
  trigger: (open: boolean) => ReactNode;
  children: ReactNode;
  onOpenChange?: (open: boolean) => void;
}

const GAP = 6;
const MARGIN = 8;

/** Native HTML popover (`popover="auto"`) anchored above a corner control button. */
export const MapPopover = ({
  label,
  align,
  triggerClassName,
  popupClassName,
  trigger,
  children,
  onOpenChange,
}: Props) => {
  const id = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  const position = useCallback(() => {
    const btn = triggerRef.current;
    const pop = popupRef.current;
    if (!btn || !pop) {
      return;
    }
    const rect = btn.getBoundingClientRect();
    const bottom = Math.max(MARGIN, window.innerHeight - rect.top + GAP);
    const maxHeight = Math.max(120, rect.top - GAP - MARGIN);
    pop.style.top = "auto";
    pop.style.bottom = `${bottom}px`;
    pop.style.maxHeight = `${maxHeight}px`;
    pop.style.maxWidth = `${Math.max(180, window.innerWidth - MARGIN * 2)}px`;
    if (align === "start") {
      pop.style.left = `${Math.max(MARGIN, rect.left)}px`;
      pop.style.right = "auto";
    } else {
      pop.style.left = "auto";
      pop.style.right = `${Math.max(MARGIN, window.innerWidth - rect.right)}px`;
    }
  }, [align]);

  useEffect(() => {
    const pop = popupRef.current;
    const onBeforeToggle = (e: Event) => {
      if ("newState" in e && e.newState === "open") {
        position();
      }
    };
    pop?.addEventListener("beforetoggle", onBeforeToggle);
    return () => {
      pop?.removeEventListener("beforetoggle", onBeforeToggle);
    };
  }, [position]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        popupRef.current?.hidePopover();
      }
    };
    if (open) {
      position();
      window.addEventListener("resize", position);
      window.addEventListener("keydown", onKey);
    }
    return () => {
      window.removeEventListener("resize", position);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, position]);

  const handleToggle = (e: ToggleEvent<HTMLDivElement>) => {
    const next = e.newState === "open";
    if (next) {
      position();
    }
    setOpen(next);
    onOpenChange?.(next);
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        popoverTarget={id}
        onClick={position}
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="dialog"
        title={label}
        data-popup-open={open ? "" : undefined}
        className={triggerClassName}
      >
        {trigger(open)}
      </button>
      <div
        ref={popupRef}
        id={id}
        popover="auto"
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a native popover; a <dialog> element brings its own styles and behaviour
        role="dialog"
        aria-label={label}
        onToggle={handleToggle}
        className={`fixed inset-auto m-0 overflow-y-auto border-0 p-0 text-left ${popupClassName}`}
      >
        {children}
      </div>
    </>
  );
};
