import type { Icon } from "../../lib/catalog.ts";

// `mini`: the sidebar's small copy (a few KB), fetched at once, in the background, rather than when
// it scrolls near: all of them are there before a quick scroll reaches them.
export function IconImage({
  icon,
  name,
  mini = false,
  className = "",
}: {
  icon: Icon;
  name: string;
  mini?: boolean;
  className?: string;
}) {
  return (
    <img
      src={`${import.meta.env.BASE_URL}${mini ? icon.mini : icon.thumb}`}
      alt={name}
      loading={mini ? "eager" : "lazy"}
      fetchPriority={mini ? "low" : "auto"}
      decoding="async"
      draggable={false}
      className={`object-contain drop-shadow-sm ${className}`}
      // An early icon drawn at 32 or 48 px is enlarged pixel by pixel, as it was drawn, not blurred.
      style={
        !mini && icon.px && icon.px <= 48
          ? { imageRendering: "pixelated" }
          : undefined
      }
    />
  );
}
