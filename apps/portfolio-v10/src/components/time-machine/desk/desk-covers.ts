import { getLampConfig } from "@/components/lighting/lamp/desk-lamp";
import { FALLOFF_STEPS, getRoomFalloff } from "@/lib/lamp/room-falloff";

/**
 * What dims the desk are pictures lying on it: the lamp's room and the
 * charging car's shade. Each ends somewhere past the page, and is one even
 * tone by there; from there on the journey's layer goes on with that tone
 * (ground.glsl), so that the desk has no edge to be seen from the side.
 */
interface DeskCover {
  /** Where it lies on the flat desk: left, top, right and bottom, px. */
  box: readonly [number, number, number, number];
  /** Its tone at its edges, premultiplied, 0 to 1. */
  tone: readonly [number, number, number, number];
}

const NONE: DeskCover = { box: [0, 0, 0, 0], tone: [0, 0, 0, 0] };

let covers = { room: NONE, shade: NONE };

const getBox = (element: Element): DeskCover["box"] => {
  const { bottom, left, right, top } = element.getBoundingClientRect();
  return [left, top, right, bottom];
};

/**
 * Worked out from the lamp, not read from the canvas: that waited 40ms for
 * the GPU, at the click that starts the trip. Past the pool the room is all
 * one tone (desk-lamp-room-gradient.ts).
 */
const readRoom = (canvas: HTMLCanvasElement | null): DeskCover => {
  const box = canvas && getBox(canvas);
  if (!(box && box[2] > box[0])) {
    return NONE;
  }
  const shown = Number(canvas.style.opacity || 1);
  const [red, green, blue, alpha] =
    getRoomFalloff(getLampConfig())[FALLOFF_STEPS];
  return {
    box,
    tone: [red * shown, green * shown, blue * shown, alpha * shown],
  };
};

/** Takes them in while `desk` lies flat and square on the screen. */
export const readDeskCovers = (desk: HTMLElement) => {
  const shade = desk.querySelector("[data-charge-shade]");
  covers = {
    room: readRoom(desk.querySelector("[data-lamp-room] > canvas")),
    // How dark it is changes on the way: layer-uniforms.ts knows.
    shade: shade ? { ...NONE, box: getBox(shade) } : NONE,
  };
};

export const getDeskCovers = () => covers;
