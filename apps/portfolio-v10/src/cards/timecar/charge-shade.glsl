// The desk as the car charges: its lamps go down, but for a pool round the
// car, and the light of the charge lies on it. One surface, dithered before
// it is rounded to 8 bits: two stacked CSS gradients showed as rings.
uniform vec4 uPool;
uniform vec4 uGlow;
// Its left, top, width and height, from the car's middle, px.
uniform vec4 uFrame;

in vec2 vAt;
out vec4 outColor;

float hash(vec2 p) {
  p = fract(p * vec2(443.897, 441.423));
  p += dot(p, p.yx + 19.19);
  return fract((p.x + p.y) * p.x);
}

void main() {
  float dark = getRoomDark(vAt, uPool.xyz);
  vec2 glow = (vAt - uGlow.xy) * vec2(0.86, 1.0);
  float light = uGlow.z * pow(1.0 + dot(glow, glow) / 21000.0, -1.7);
  vec3 color = vec3(0.022, 0.03, 0.062) * dark + vec3(0.13, 0.26, 0.42) * light;
  vec2 seed = gl_FragCoord.xy + 0.5;
  // Two throws make a triangle, whose grain does not come and go.
  float a = hash(seed) + hash(seed + 71.3) - 1.0;
  float b = hash(seed + 137.7) + hash(seed + 211.9) - 1.0;
  outColor = clamp(vec4(color + b / 255.0, dark + a * 1.2 / 255.0), 0.0, 1.0);
  // Its edges, off the page, fade out: the time machine sees the desk from the
  // side, and goes on from there (desk-covers.ts, ground.glsl).
  vec2 at = (vAt - uFrame.xy) / uFrame.zw;
  vec2 kept = clamp(min(at, 1.0 - at) / 0.04, 0.0, 1.0);
  outColor *= kept.x * kept.y;
}
