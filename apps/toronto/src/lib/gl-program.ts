// Compiling a WebGL2 program and looking up its uniforms and attributes.

type Uniforms = Record<string, WebGLUniformLocation | null>;

export interface Program {
  program: WebGLProgram;
  u: Uniforms;
  attrib: (name: string) => number;
}

export const compile = (
  gl: WebGL2RenderingContext,
  vs: string,
  fs: string
): Program => {
  const program = gl.createProgram();
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vs],
    [gl.FRAGMENT_SHADER, fs],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) {
      throw new Error("shader");
    }
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    const compiled: unknown = gl.getShaderParameter(shader, gl.COMPILE_STATUS);
    if (compiled !== true && !gl.isContextLost()) {
      throw new Error(gl.getShaderInfoLog(shader) ?? "shader");
    }
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  const linked: unknown = gl.getProgramParameter(program, gl.LINK_STATUS);
  if (linked !== true && !gl.isContextLost()) {
    throw new Error(gl.getProgramInfoLog(program) ?? "program");
  }
  const u: Uniforms = {};
  const n = Number(gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS));
  for (let i = 0; i < n; i += 1) {
    const info = gl.getActiveUniform(program, i);
    if (!info) {
      throw new Error("uniform");
    }
    const name = info.name.replace(/\[0\]$/u, "");
    u[name] = gl.getUniformLocation(program, name);
  }
  return { program, u, attrib: (name) => gl.getAttribLocation(program, name) };
};
