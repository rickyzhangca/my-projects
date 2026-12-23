import { buildProgram } from "@/lib/webgl-program";

const HEADER = `#version 300 es
precision highp float;
`;

/** One WebGL2 program that fills its canvas, built without a stall. */
export interface ChargeScreen {
  destroy: () => void;
  /** Runs it over the whole canvas, at the size the canvas has now. */
  draw: (setUniforms: (at: UniformFinder) => void) => void;
  gl: WebGL2RenderingContext;
}

type UniformFinder = (name: string) => WebGLUniformLocation | null;

/** `getAt` is GLSL for `vAt` from `corner`, 0 to 1, y down. */
export const createChargeScreen = async (
  canvas: HTMLCanvasElement,
  name: string,
  fragment: string,
  getAt: string
): Promise<ChargeScreen> => {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: false,
    premultipliedAlpha: true,
  });
  if (!gl) {
    throw new Error("No WebGL2");
  }
  const program = await buildProgram(
    gl,
    name,
    `${HEADER}out vec2 vAt;
uniform vec4 uFrame;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0;
  gl_Position = vec4(corner.x * 2.0 - 1.0, 1.0 - corner.y * 2.0, 0.0, 1.0);
  vAt = ${getAt};
}`,
    HEADER + fragment
  );
  const empty = gl.createVertexArray();
  const locations = new Map<string, WebGLUniformLocation | null>();
  const find: UniformFinder = (uniform) => {
    let location = locations.get(uniform);
    if (location === undefined) {
      location = gl.getUniformLocation(program, uniform);
      locations.set(uniform, location);
    }
    return location;
  };
  return {
    destroy: () => {
      gl.deleteProgram(program);
      gl.deleteVertexArray(empty);
    },
    draw: (setUniforms) => {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(program);
      setUniforms(find);
      gl.bindVertexArray(empty);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    gl,
  };
};
