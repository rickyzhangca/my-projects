import type { IBlueprintCard } from "@/supabase";
import { getForeground, tw } from "@/utils";

export const ProfilePic = ({
  size,
  color,
  name,
}: {
  size?: "sm" | "md" | "lg";
  color?: IBlueprintCard["user_color"];
  name?: IBlueprintCard["user_handle"];
}) => (
  <span
    className={tw(
      "relative flex size-7 shrink-0 overflow-hidden rounded-full",
      size === "lg" && "size-10",
      size === "sm" && "size-5"
    )}
    style={{
      backgroundColor: color ?? "#1D86C7",
      color: getForeground(color ?? "#fff"),
    }}
  >
    <span
      className={tw(
        "flex h-full w-full items-center justify-center rounded-full font-medium opacity-80 select-none",
        size === "lg" && "text-xl"
      )}
    >
      {name ? name.slice(0, 1).toUpperCase() : "F"}
    </span>
  </span>
);
