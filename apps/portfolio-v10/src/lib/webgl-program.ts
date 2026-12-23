const compile = (
  gl: WebGL2RenderingContext,
  type: number,
  source: string
): WebGLShader => {
  const shader = gl.createShader(type);
  if (!shader) {
    throw new Error("Could not create a shader");
  }
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
};

/** Polls parallel compilation rather than blocking the main thread. */
const whenLinked = (gl: WebGL2RenderingContext, program: WebGLProgram) =>
  new Promise<void>((resolve, reject) => {
    const parallel = gl.getExtension("KHR_parallel_shader_compile");
    const poll = () => {
      if (
        !parallel ||
        gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)
      ) {
        resolve();
      } else if (gl.isContextLost()) {
        reject(new Error("WebGL2 context lost"));
      } else {
        requestAnimationFrame(poll);
      }
    };
    poll();
  });

/** Builds a program off the main thread where the browser can. */
export const buildProgram = async (
  gl: WebGL2RenderingContext,
  name: string,
  vertexSource: string,
  fragmentSource: string
) => {
  const program = gl.createProgram();
  const vertex = compile(gl, gl.VERTEX_SHADER, vertexSource);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentSource);
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  await whenLinked(gl, program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = [vertex, fragment]
      .map((shader) => gl.getShaderInfoLog(shader))
      .join("");
    throw new Error(
      `${name} shader failed to build: ${log}${gl.getProgramInfoLog(program)}`
    );
  }
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  return program;
};
