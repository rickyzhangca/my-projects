import { compile } from "./gl-program";
import type { Program } from "./gl-program";
import { SEGMENT } from "./transit-data";
import type { LinePass, Segments, StopPass, Stops } from "./transit-passes";
import { LINE_FS, LINE_VS, STOP_FS, STOP_VS } from "./transit-shaders";

// The GPU side of the transit layers (transit.ts), drawn in the map's WebGL context: line segments and stops as
// instanced quads, shaped in the fragment shader (a segment is a capsule, so lines get round joins and caps; a stop is
// a filled ring). Sizes are CSS px, so lines stay sharp and the same width at every zoom. Nothing here knows about
// modes or styles.

/** Where the view is: map px at the canvas's top left, CSS px per map px, the canvas's CSS size, device px per CSS px. */
export interface View {
  origin: [number, number];
  k: number;
  size: [number, number];
  dpr: number;
}

export type RGBA = [number, number, number, number];

export class TransitGL {
  readonly gl: WebGL2RenderingContext;
  private readonly line: Program;
  private readonly stop: Program;
  private readonly quad: WebGLBuffer;

  /** On the map's own context (a MapLibre custom layer: transit.ts). */
  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;
    this.line = compile(gl, LINE_VS, LINE_FS);
    this.stop = compile(gl, STOP_VS, STOP_FS);
    this.quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW
    );
  }

  private corner(loc: number) {
    const { gl } = this;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(loc, 0);
  }

  segments(data: Float32Array, old?: Segments): Segments {
    const { gl } = this;
    const s = old ?? {
      vao: gl.createVertexArray(),
      buffer: gl.createBuffer(),
      count: 0,
    };
    gl.bindVertexArray(s.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, s.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    if (!old) {
      const stride = SEGMENT * 4;
      for (const [name, size, offset] of [
        ["a_p0", 2, 0],
        ["a_p1", 2, 8],
        ["a_along", 1, 16],
        ["a_group", 1, 20],
      ] as const) {
        const loc = this.line.attrib(name);
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, offset);
        gl.vertexAttribDivisor(loc, 1);
      }
      this.corner(this.line.attrib("a_corner"));
    }
    gl.bindVertexArray(null);
    s.count = data.length / SEGMENT;
    return s;
  }

  stops(groups: Float32Array[], old?: Stops): Stops {
    const { gl } = this;
    const s = old ?? {
      vao: gl.createVertexArray(),
      buffer: gl.createBuffer(),
      ranges: [],
    };
    const all = new Float32Array(groups.reduce((n, g) => n + g.length, 0));
    s.ranges = [];
    let at = 0;
    for (const g of groups) {
      all.set(g, at);
      s.ranges.push({ first: at / 2, count: g.length / 2 });
      at += g.length;
    }
    gl.bindVertexArray(s.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, s.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, all, gl.STATIC_DRAW);
    if (!old) {
      this.corner(this.stop.attrib("a_corner"));
    }
    gl.bindVertexArray(null);
    return s;
  }

  delete(x: Segments | Stops) {
    this.gl.deleteVertexArray(x.vao);
    this.gl.deleteBuffer(x.buffer);
  }

  /** Before drawing, each frame: premultiplied colours over what's drawn (as MapLibre already sets it up). */
  begin() {
    const { gl } = this;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  private view(p: Program, view: View) {
    const { gl } = this;
    gl.useProgram(p.program);
    gl.uniform2f(p.u.u_origin, ...view.origin);
    gl.uniform1f(p.u.u_k, view.k);
    gl.uniform2f(p.u.u_size, ...view.size);
    gl.uniform1f(p.u.u_dpr, view.dpr);
  }

  drawLines(s: Segments, view: View, pass: LinePass) {
    if (!s.count) {
      return;
    }
    const { gl, line } = this;
    this.view(line, view);
    gl.uniform1f(line.u.u_half, pass.half);
    gl.uniform1f(line.u.u_dash, pass.dash ? 1 : 0);
    gl.uniform1f(line.u.u_one, pass.colour ? 1 : 0);
    if (pass.colour) {
      gl.uniform4f(line.u.u_colour, ...pass.colour);
    }
    if (pass.colours) {
      gl.uniform4fv(line.u.u_colours, pass.colours);
    }
    if (pass.dashed) {
      gl.uniform1fv(line.u.u_dashed, pass.dashed);
    }
    gl.bindVertexArray(s.vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, s.count);
    gl.bindVertexArray(null);
  }

  drawStops(s: Stops, group: number, view: View, pass: StopPass) {
    const range = s.ranges[group];
    if (!range?.count) {
      return;
    }
    const { gl, stop } = this;
    this.view(stop, view);
    gl.uniform1f(stop.u.u_r, pass.r);
    gl.uniform1f(stop.u.u_lw, pass.lw);
    gl.uniform4f(stop.u.u_fill, ...pass.fill);
    gl.uniform4f(stop.u.u_stroke, ...pass.stroke);
    gl.uniform1f(stop.u.u_opacity, pass.opacity);
    gl.bindVertexArray(s.vao);
    // (No base instance in WebGL2: the group's range by where its positions start.)
    const loc = stop.attrib("a_pos");
    gl.bindBuffer(gl.ARRAY_BUFFER, s.buffer);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 8, range.first * 8);
    gl.vertexAttribDivisor(loc, 1);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, range.count);
    gl.bindVertexArray(null);
  }
}
