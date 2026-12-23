import { TUBE_POINTS } from "@/lib/time-machine/timecar-tubes";
import tubeLight from "@/lib/time-machine/tube-light.glsl?raw";

import roomDark from "../room-dark.glsl?raw";
import { MARGIN } from "./charge-config";
import glowSource from "./charge-glow.glsl?raw";
import { type ChargeScreen, createChargeScreen } from "./charge-screen";

export interface RoomDark {
  dark: number;
  pool: number;
  poolAt: number;
}

interface EmissionFrame {
  /** How far into its run it is, 0 parked. */
  drive: number;
  heads: number;
  level: number;
  now: number;
  /** The room's dark on it, as room-dark.glsl has it. */
  room: RoomDark;
  surge: number;
  tails: number;
}

const POINTS = TUBE_POINTS.flatMap(({ group, tube, x, y }) => [
  x,
  y,
  tube,
  group,
]);
const SOURCE = `#define TUBE_COUNT ${TUBE_POINTS.length}\n${tubeLight}${roomDark}${glowSource}`;

const uploadPhoto = (gl: WebGL2RenderingContext, photo: HTMLImageElement) => {
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, photo);
  gl.generateMipmap(gl.TEXTURE_2D);
  for (const wrap of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) {
    gl.texParameteri(gl.TEXTURE_2D, wrap, gl.CLAMP_TO_EDGE);
  }
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_MIN_FILTER,
    gl.LINEAR_MIPMAP_LINEAR
  );
};

/** What the charging car gives off (charge-glow.glsl), over its own photo. */
export const createEmission = (
  canvas: HTMLCanvasElement,
  width: number,
  height: number
) => {
  let screen: ChargeScreen | undefined;
  let isDisposed = false;
  let isDrawn = false;
  const load = async (photo: HTMLImageElement) => {
    const built = await createChargeScreen(
      canvas,
      "Charge glow",
      SOURCE,
      "corner * uFrame.xy - uFrame.z"
    );
    if (isDisposed) {
      built.destroy();
      return;
    }
    uploadPhoto(built.gl, photo);
    screen = built;
  };
  const clear = () => {
    if (screen && isDrawn) {
      isDrawn = false;
      screen.gl.clearColor(0, 0, 0, 0);
      screen.gl.clear(screen.gl.COLOR_BUFFER_BIT);
    }
  };
  return {
    clear,
    destroy: () => {
      isDisposed = true;
      screen?.destroy();
      screen = undefined;
    },
    isDrawn: () => isDrawn,
    draw: (frame: EmissionFrame, pixelRatio: number) => {
      const { drive, heads, level, now, room, surge, tails } = frame;
      if (!screen) {
        return;
      }
      if (level <= 0 && room.dark <= 0 && heads <= 0 && tails <= 0) {
        clear();
        return;
      }
      const across = width + MARGIN * 2;
      const down = height + MARGIN * 2;
      const pixelWidth = Math.round(across * pixelRatio);
      const pixelHeight = Math.round(down * pixelRatio);
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
      const { draw, gl } = screen;
      draw((at) => {
        gl.uniform4f(at("uFrame"), across, down, MARGIN, 0);
        gl.uniform2f(at("uSize"), width, height);
        gl.uniform1f(at("uMargin"), MARGIN);
        gl.uniform4fv(at("uTubes"), POINTS);
        // Short of a minute, where the noise still has its precision.
        gl.uniform1f(at("uTime"), (now / 1000) % 60);
        gl.uniform4f(at("uCharge"), level, 0, heads, tails);
        gl.uniform3f(at("uRoom"), room.dark, room.pool, room.poolAt);
        gl.uniform2f(at("uDrive"), drive, surge);
      });
      isDrawn = true;
    },
    load,
  };
};
