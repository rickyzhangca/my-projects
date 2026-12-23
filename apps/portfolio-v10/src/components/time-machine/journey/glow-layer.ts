import type { Pass } from "./passes";
import { UNITS } from "./units";

/** How much smaller than the picture the glow starts out. */
const SHRINK = 4;
const LEVELS = 5;
/** The steps of glow.glsl. */
const STEP = { add: 1, show: 2, shrink: 0 } as const;
/** How much of each wider, softer level is in the one before it. */
const SPREAD = 0.8;

/** Its light in the air, and what the floor shows of it. */
export type Glow = "air" | "floor";

interface Level {
  height: number;
  target: WebGLFramebuffer;
  texture: WebGLTexture;
  width: number;
}

/**
 * Draws what glows small and spreads its light out, to lay on the picture
 * later: all of it before the picture is begun. Leaving that half way has the
 * GPU put it away and fetch it again, which costs more than all of this.
 */
export const createGlowLayer = (
  gl: WebGL2RenderingContext,
  { at, program }: Pass,
  empty: WebGLVertexArrayObject | null
) => {
  // Eight bits would show the wide, faint end of it in rings.
  const isDeep = Boolean(gl.getExtension("EXT_color_buffer_float"));
  let firsts: Record<Glow, Level> | undefined;
  /** What both go through, each smaller than the last. */
  let rest: Level[] = [];

  const createLevel = (width: number, height: number): Level => {
    const level = {
      height: Math.max(1, Math.ceil(height)),
      target: gl.createFramebuffer(),
      texture: gl.createTexture(),
      width: Math.max(1, Math.ceil(width)),
    };
    gl.bindTexture(gl.TEXTURE_2D, level.texture);
    gl.texStorage2D(
      gl.TEXTURE_2D,
      1,
      isDeep ? gl.RGBA16F : gl.RGBA8,
      level.width,
      level.height
    );
    for (const [name, value] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ] as const) {
      gl.texParameteri(gl.TEXTURE_2D, name, value);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, level.target);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      level.texture,
      0
    );
    return level;
  };
  const reserve = (fullWidth: number, fullHeight: number) => {
    const width = Math.ceil(fullWidth / SHRINK);
    const height = Math.ceil(fullHeight / SHRINK);
    if (firsts?.air.width === width && firsts.air.height === height) {
      return firsts;
    }
    for (const level of [...Object.values(firsts ?? {}), ...rest]) {
      gl.deleteFramebuffer(level.target);
      gl.deleteTexture(level.texture);
    }
    firsts = {
      air: createLevel(width, height),
      floor: createLevel(width, height),
    };
    rest = Array.from({ length: LEVELS - 1 }, (_, i) =>
      createLevel(width / 2 ** (i + 1), height / 2 ** (i + 1))
    );
    return firsts;
  };
  const run = (
    step: number,
    from: Level,
    onto: { height: number; width: number },
    share: number
  ) => {
    gl.bindTexture(gl.TEXTURE_2D, from.texture);
    gl.uniform4f(at.uGlowStep, 1 / onto.width, 1 / onto.height, step, share);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const start = () => {
    gl.useProgram(program);
    gl.bindVertexArray(empty);
    gl.disable(gl.DEPTH_TEST);
    gl.activeTexture(gl.TEXTURE0 + UNITS.glow);
  };
  const enter = (level: Level) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, level.target);
    gl.viewport(0, 0, level.width, level.height);
  };

  return {
    /** Spreads out what `drawSource` draws; before the picture is begun. */
    prepare: (
      glow: Glow,
      width: number,
      height: number,
      drawSource: () => void
    ) => {
      gl.activeTexture(gl.TEXTURE0 + UNITS.glow);
      const levels = [reserve(width, height)[glow], ...rest];
      // Nothing may read what is being drawn on.
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.activeTexture(gl.TEXTURE0);
      enter(levels[0]);
      gl.clear(gl.COLOR_BUFFER_BIT);
      drawSource();
      start();
      gl.disable(gl.BLEND);
      for (let i = 1; i < LEVELS; i += 1) {
        enter(levels[i]);
        run(STEP.shrink, levels[i - 1], levels[i], 1);
      }
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      for (let i = LEVELS - 1; i > 0; i -= 1) {
        enter(levels[i - 1]);
        run(STEP.add, levels[i], levels[i - 1], SPREAD);
      }
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.activeTexture(gl.TEXTURE0);
    },
    /** Lays it on the picture. */
    show: (glow: Glow, width: number, height: number, strength: number) => {
      if (firsts) {
        start();
        run(STEP.show, firsts[glow], { height, width }, strength);
        gl.activeTexture(gl.TEXTURE0);
      }
    },
  };
};

export type GlowLayer = ReturnType<typeof createGlowLayer>;
