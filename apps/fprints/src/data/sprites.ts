import sprites from "@/data/sprites.json";

export interface Sprite {
  file: string;
  /** Size of the whole sheet. */
  sheet: { width: number; height: number };
  /** The icon's part of the sheet, without its empty margins. */
  crop: { x: number; y: number; width: number; height: number };
  /** Where that part sits in the full icon. */
  icon: { x: number; y: number; width: number; height: number };
}

const sheets = sprites.sheets as [string, number, number][];
const icons: Record<string, number[] | undefined> = sprites.icons;

/** An icon on the renderer's sprite sheets, for those cdn.json lacks. */
export const getSprite = (name: string): Sprite | null => {
  const entry = Object.hasOwn(icons, name) ? icons[name] : undefined;
  if (!entry) {
    return null;
  }
  const [sheet, x, y, width, height, left, top, fullWidth, fullHeight] = entry;
  const [file, sheetWidth, sheetHeight] = sheets[sheet];
  return {
    file,
    sheet: { width: sheetWidth, height: sheetHeight },
    crop: { x, y, width, height },
    icon: { x: left, y: top, width: fullWidth, height: fullHeight },
  };
};
