import { FileQuestion } from "lucide-react";

import { FPSR_CDN_ASSETS_BASE } from "@/components/fpsr-viewer/cdn-version";
import { getSprite } from "@/data/sprites";
import type { Sprite } from "@/data/sprites";
import { useCdnStore } from "@/store";
import { tw } from "@/utils/tw";

interface GameIconProps {
  name: string;
  /** Sets the size, and the position if any. */
  className: string;
}

const percent = (part: number, whole: number) => `${(part / whole) * 100}%`;

const SpriteIcon = ({
  name,
  className,
  sprite: { file, sheet, crop, icon },
}: GameIconProps & { sprite: Sprite }) => (
  <span role="img" aria-label={name} className={tw("block", className)}>
    <span className="relative block size-full">
      <span
        className="absolute block overflow-hidden"
        style={{
          left: percent(icon.x, icon.width),
          top: percent(icon.y, icon.height),
          width: percent(crop.width, icon.width),
          height: percent(crop.height, icon.height),
        }}
      >
        <img
          src={`${FPSR_CDN_ASSETS_BASE}/${file}`}
          alt=""
          // The CDN answers this site by its Origin header, sent only with CORS.
          crossOrigin="anonymous"
          className="absolute max-w-none"
          style={{
            left: percent(-crop.x, crop.width),
            top: percent(-crop.y, crop.height),
            width: percent(sheet.width, crop.width),
            height: percent(sheet.height, crop.height),
          }}
        />
      </span>
    </span>
  </span>
);

/** The game's icon for an item, entity, signal and so on, by its name. */
export const GameIcon = ({ name, className }: GameIconProps) => {
  const getCdnUrl = useCdnStore((state) => state.getCdnUrl);
  const url = getCdnUrl(name);
  if (url) {
    return <img src={url} alt={name} className={className} />;
  }

  const sprite = getSprite(name);
  if (sprite) {
    return <SpriteIcon name={name} className={className} sprite={sprite} />;
  }

  // A mod's, most likely.
  return (
    <FileQuestion
      className={tw("text-steel-600", className)}
      absoluteStrokeWidth
      strokeWidth={1.5}
      aria-label={name}
    />
  );
};
