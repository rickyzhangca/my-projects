import { FOLDER_COVER_COLOR } from "./card-group-constants";
import type { StackCoverWithSize, useStackCover } from "./card-group-cover";

/**
 * The board a folder's lighting draws: a company cover's printed board and
 * logo, or a plain folder's stock and tint.
 */
export const folderBoardProps = (
  cover: StackCoverWithSize,
  logoRect: ReturnType<typeof useStackCover>["coverLogoRect"]
) => {
  if (cover.kind !== "cover") {
    return {
      boardBase: FOLDER_COVER_COLOR,
      tint: cover.content.optics?.tint,
    };
  }
  const { board } = cover.content;
  return {
    boardBase: board.base,
    glows: board.glows,
    logo: {
      finish: board.logoFinish,
      rect: logoRect,
      relief: cover.content.logoRelief,
      src: cover.content.litLogo ?? cover.content.logo,
    },
    pattern: board.pattern,
    tint: board.accent,
  };
};
