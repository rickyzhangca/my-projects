import { syncPausedLampNow } from "@/components/lighting/lamp/desk-lamp";
import { flushDraws } from "@/components/lighting/surface/lit-surface-pacing";
import { withWholeDraw } from "@/components/lighting/surface/lit-surface-whole";
import {
  getWindowRect,
  type TimelineGeometry,
} from "@/lib/time-machine/time-machine";

/** Wide enough for the moment the slice shows it (journey/layer.ts). */
const WIDTH_PX = 1024;
/** The car is gone by the time it is seen. */
const ITEMS = ".canvas-entrance-item:not([data-canvas-item-id='timecar-item'])";

/** The sheets inside a closed folder, under its cover, and spoken labels. */
const NOT_SEEN = "[data-expanded='false'] [data-lamp-stack-card], .sr-only";

/** How `element` is turned and scaled on `desk`, without where it is. */
const getTurn = (element: Element, desk: HTMLElement) => {
  let turn = new DOMMatrix();
  for (let at: Element | null = element; at && at !== desk;) {
    const { rotate, scale, transform } = getComputedStyle(at);
    const own = new DOMMatrix(transform === "none" ? "" : transform);
    const [across, down = across] = scale.split(" ").map(Number);
    turn = new DOMMatrix()
      .rotate(Number.parseFloat(rotate) || 0)
      .scale(across || 1, down || 1)
      .multiply(own)
      .multiply(turn);
    at = at.parentElement;
  }
  return turn;
};

/** Lets `draw` work round the middle of `box`, turned as `element` is. */
const drawTurned = (
  context: CanvasRenderingContext2D,
  box: DOMRect,
  { a, b, c, d }: DOMMatrix,
  draw: () => void
) => {
  context.save();
  context.translate(box.x + box.width / 2, box.y + box.height / 2);
  context.transform(a, b, c, d, 0, 0);
  draw();
  context.restore();
};

const isSeen = (element: Element, box: DOMRect) =>
  box.right > 0 &&
  box.bottom > 0 &&
  box.left < window.innerWidth &&
  box.top < window.innerHeight &&
  !element.closest(NOT_SEEN) &&
  element.checkVisibility({ opacityProperty: true, visibilityProperty: true });

/** Its words, each where the page has it. */
const drawText = (
  context: CanvasRenderingContext2D,
  text: Text,
  desk: HTMLElement
) => {
  const parent = text.parentElement;
  if (!(parent && isSeen(parent, parent.getBoundingClientRect()))) {
    return;
  }
  const sheet = parent.closest("[data-paper-frame]")?.getBoundingClientRect();
  const { color, fontFamily, fontSize, fontWeight, letterSpacing } =
    getComputedStyle(parent);
  const turn = getTurn(parent, desk);
  context.font = `${fontWeight} ${fontSize} ${fontFamily}`;
  context.letterSpacing = letterSpacing === "normal" ? "0px" : letterSpacing;
  context.fillStyle = color;
  context.textAlign = "center";
  context.textBaseline = "middle";
  const range = document.createRange();
  for (const word of text.data.matchAll(/\S+/gu)) {
    range.setStart(text, word.index);
    range.setEnd(text, word.index + word[0].length);
    const box = range.getBoundingClientRect();
    if (sheet && box.bottom > sheet.bottom) {
      return;
    }
    drawTurned(context, box, turn, () => context.fillText(word[0], 0, 0));
  }
};

const drawItem = (
  context: CanvasRenderingContext2D,
  root: HTMLElement,
  desk: HTMLElement
) => {
  for (const sheet of root.querySelectorAll("[data-paper-frame]")) {
    const box = sheet.getBoundingClientRect();
    if (isSeen(sheet, box)) {
      context.fillStyle = getComputedStyle(sheet).backgroundColor;
      context.fillRect(box.x, box.y, box.width, box.height);
    }
  }
  for (const part of root.querySelectorAll<
    HTMLCanvasElement | HTMLImageElement
  >("canvas, img")) {
    const box = part.getBoundingClientRect();
    const { offsetHeight: height, offsetWidth: width } = part;
    if (width > 0 && part.width > 0 && isSeen(part, box)) {
      drawTurned(context, box, getTurn(part, desk), () =>
        context.drawImage(part, -width / 2, -height / 2, width, height)
      );
    }
  }
  const texts = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) {
    drawText(context, texts.currentNode as Text, desk);
  }
};

/**
 * The desk as the present's window will show it: flat, in the lamp's own
 * light, everything back in its place. Through the slice the window is drawn
 * by WebGL, which cannot see the page; a plain sheet there had the desk's
 * things pop up as the camera came through. They are WebGPU canvases, only to
 * be read in the task that drew them: hence relit just for this, before the
 * caller lights the desk as it is.
 */
export const takeDeskPicture = (
  desk: HTMLElement,
  geometry: TimelineGeometry
) => {
  const rect = getWindowRect(geometry, 0);
  const picture = document.createElement("canvas");
  const scale = WIDTH_PX / rect.width;
  picture.width = WIDTH_PX;
  picture.height = Math.round(rect.height * scale);
  const context = picture.getContext("2d");
  if (!context) {
    return null;
  }
  const roots = [...desk.querySelectorAll<HTMLElement>(ITEMS)];
  const moved = [desk, ...roots].map(
    (element) => [element, element.style.transform] as const
  );
  for (const [element] of moved) {
    element.style.transform = element === desk ? "none" : "";
  }
  withWholeDraw(() => {
    syncPausedLampNow(true);
    flushDraws();
  });
  context.scale(scale, scale);
  context.translate(-rect.x, -rect.y);
  context.fillStyle = getComputedStyle(desk).backgroundColor;
  context.fillRect(0, 0, window.innerWidth, window.innerHeight);
  const getHeight = (root: Element) =>
    Number(getComputedStyle(root).zIndex) || 0;
  for (const root of roots.toSorted((a, b) => getHeight(a) - getHeight(b))) {
    drawItem(context, root, desk);
  }
  const room = desk.querySelector<HTMLCanvasElement>(
    "[data-lamp-room] > canvas"
  );
  if (room) {
    const { height, width, x, y } = room.getBoundingClientRect();
    context.globalAlpha = Number(getComputedStyle(room).opacity);
    context.drawImage(room, x, y, width, height);
  }
  for (const [element, transform] of moved) {
    element.style.transform = transform;
  }
  return picture;
};
