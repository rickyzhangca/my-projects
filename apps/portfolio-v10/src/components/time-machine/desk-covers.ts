/**
 * What dims the desk are pictures lying on it: the lamp's room and the
 * charging car's shade. Each ends somewhere past the page, and is one even
 * tone by there; from there on the journey's layer goes on with that tone
 * (ground.glsl), so that the desk has no edge to be seen from the side.
 */
export interface DeskCover {
  /** Where it lies on the flat desk: left, top, right and bottom, px. */
  box: readonly [number, number, number, number];
  /** Its tone at its edges, premultiplied, 0 to 1. */
  tone: readonly [number, number, number, number];
}

/** This far into its canvas the lamp's room no longer fades, canvas px. */
const INSIDE = 32;
const NONE: DeskCover = { box: [0, 0, 0, 0], tone: [0, 0, 0, 0] };

let covers = { room: NONE, shade: NONE };

const getBox = (element: Element): DeskCover["box"] => {
  const { bottom, left, right, top } = element.getBoundingClientRect();
  return [left, top, right, bottom];
};

const readRoom = (canvas: HTMLCanvasElement | null): DeskCover => {
  const corner = canvas
    ?.getContext("2d")
    ?.getImageData(INSIDE, INSIDE, 1, 1).data;
  const box = canvas && getBox(canvas);
  if (!(corner && box && box[2] > box[0])) {
    return NONE;
  }
  const alpha = (corner[3] / 255) * Number(canvas.style.opacity || 1);
  const [red, green, blue] = [0, 1, 2].map((at) => (corner[at] / 255) * alpha);
  return { box, tone: [red, green, blue, alpha] };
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
