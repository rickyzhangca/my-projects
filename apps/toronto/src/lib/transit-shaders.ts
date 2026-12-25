// The GLSL of the transit layers (transit-gl.ts).

/** Most line groups a mode can have (the subway's lines, open and being built). */
export const MAX_GROUPS = 32;

export const LINE_VS = `#version 300 es
in vec2 a_corner;
in vec2 a_p0;
in vec2 a_p1;
in float a_along;
in float a_group;
uniform vec2 u_origin;
uniform float u_k;
uniform vec2 u_size;
uniform float u_half;
uniform vec4 u_colours[${MAX_GROUPS}];
uniform float u_dashed[${MAX_GROUPS}];
out vec2 v_local;
out float v_len;
out float v_start;
flat out vec4 v_colour;
flat out float v_dashed;
void main() {
  vec2 a = (a_p0 - u_origin) * u_k;
  vec2 b = (a_p1 - u_origin) * u_k;
  float len = length(b - a);
  vec2 t = len > 0.0 ? (b - a) / len : vec2(1.0, 0.0);
  vec2 n = vec2(-t.y, t.x);
  float r = u_half + 1.0;
  float along = a_corner.x < 0.0 ? -r : len + r;
  v_local = vec2(along, a_corner.y * r);
  v_len = len;
  v_start = a_along * u_k;
  int g = int(a_group);
  v_colour = u_colours[g];
  v_dashed = u_dashed[g];
  vec2 p = a + t * along + n * (a_corner.y * r);
  gl_Position = vec4(p / u_size * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
}`;

export const LINE_FS = `#version 300 es
precision highp float;
in vec2 v_local;
in float v_len;
in float v_start;
flat in vec4 v_colour;
flat in float v_dashed;
uniform float u_half;
uniform float u_dpr;
uniform float u_dash;
uniform vec4 u_colour;
uniform float u_one;
out vec4 o;
void main() {
  float at = clamp(v_local.x, 0.0, v_len);
  float off = abs(v_local.x - at);
  if (v_dashed * u_dash > 0.5) {
    // Dashes 1.4 widths long, every 3.8 widths, with round caps (as canvas draws [1.4w, 2.4w] with round caps).
    float w = 2.0 * u_half;
    float dash = 1.4 * w;
    float period = 3.8 * w;
    float u = mod(v_start + at, period);
    off += u > dash ? min(u - dash, period - u) : 0.0;
  }
  float d = length(vec2(off, v_local.y)) - u_half;
  float a = clamp(0.5 - d * u_dpr, 0.0, 1.0);
  if (a <= 0.0) discard;
  vec4 c = u_one > 0.5 ? u_colour : v_colour;
  a *= c.a;
  o = vec4(c.rgb * a, a);
}`;

export const STOP_VS = `#version 300 es
in vec2 a_corner;
in vec2 a_pos;
uniform vec2 u_origin;
uniform float u_k;
uniform vec2 u_size;
uniform float u_r;
uniform float u_lw;
out vec2 v_local;
void main() {
  float r = u_r + u_lw * 0.5 + 1.0;
  v_local = a_corner * r;
  vec2 p = (a_pos - u_origin) * u_k + v_local;
  gl_Position = vec4(p / u_size * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
}`;

export const STOP_FS = `#version 300 es
precision highp float;
in vec2 v_local;
uniform float u_r;
uniform float u_lw;
uniform float u_dpr;
uniform vec4 u_fill;
uniform vec4 u_stroke;
uniform float u_opacity;
out vec4 o;
void main() {
  float d = length(v_local);
  float outer = clamp(0.5 - (d - u_r - u_lw * 0.5) * u_dpr, 0.0, 1.0);
  if (outer <= 0.0) discard;
  float inner = clamp(0.5 - (d - u_r + u_lw * 0.5) * u_dpr, 0.0, 1.0);
  vec4 c = mix(u_stroke, u_fill, inner);
  float a = outer * c.a * u_opacity;
  o = vec4(c.rgb * a, a);
}`;
