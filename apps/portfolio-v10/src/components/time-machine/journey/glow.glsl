// The fire's light where it is not the fire: in the air and the lens round it,
// and spread over the floor below it. The fire is drawn small once more
// (glow-layer.ts), made smaller and smaller, and added up on the way back.
uniform sampler2D uGlow;
// xy: a px of what is drawn on, over its size; z: which step; w: how much.
uniform vec4 uGlowStep;

out vec4 outColor;

const vec2 CORNERS[4] = vec2[4](vec2(-1.0), vec2(1.0, -1.0), vec2(-1.0, 1.0), vec2(1.0));

float hash2(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  vec2 at = gl_FragCoord.xy * uGlowStep.xy;
  vec2 texel = 1.0 / vec2(textureSize(uGlow, 0));
  if (uGlowStep.z < 0.5) {
    // Smaller.
    vec4 sum = texture(uGlow, at) * 4.0;
    for (int i = 0; i < 4; i += 1) {
      sum += texture(uGlow, at + CORNERS[i] * texel);
    }
    outColor = sum / 8.0;
    return;
  }
  // Larger again, softly.
  vec4 sum = vec4(0.0);
  for (int i = 0; i < 4; i += 1) {
    vec2 corner = CORNERS[i] * 0.5 * texel;
    sum += texture(uGlow, at + corner) * 2.0;
    sum += texture(uGlow, at + vec2(corner.x + corner.y, corner.y - corner.x));
  }
  vec4 glow = sum / 12.0 * uGlowStep.w;
  if (uGlowStep.z > 1.5) {
    float bright = min(max(glow.r, max(glow.g, glow.b)), 1.0);
    // Its long, dark slopes would show in steps.
    float grit = (hash2(gl_FragCoord.xy * 0.713) + hash2(gl_FragCoord.yx * 0.391) - 1.0) / 255.0;
    glow = max(vec4(min(glow.rgb, 1.0), bright) + grit * step(0.002, bright), 0.0);
  }
  outColor = glow;
}
