// What the fire does to the ground past the slice, seen through it as well.
// x: how much of the fire's light is left.
uniform vec2 uFire;
// How each metre of the two tracks burns (fire.ts), and how long one is, px.
uniform sampler2D uBurn;
uniform float uBurnLength;

out vec4 outColor;

// The burning tracks: the light of the flames on the ground, soot under them,
// and what glows on once they are out, grain by grain. In `soot`, how black.
vec3 getTracks(vec2 p, out float soot) {
  float metre = uRoad.z;
  vec3 light = vec3(0.0);
  soot = 0.0;
  float worn = 0.75 + 0.5 * noise2(p / (0.5 * metre)) * noise2(p / (0.07 * metre) + 3.0);
  for (float side = -1.0; side < 2.0; side += 2.0) {
    vec4 burn = texture(uBurn, vec2(p.x / uBurnLength, 0.5 + 0.25 * side));
    float rough = noise2(p / (0.11 * metre) + side * 19.0) - 0.5;
    float across = abs(p.y - side * 0.76 * metre) + rough * 0.07 * metre;
    float bed = smoothstep(0.17 * metre, 0.05 * metre, across);
    float leap = 0.7 + 0.6 * noise2(vec2(p.x / (0.5 * metre), uTime * 9.0 + side * 7.0));
    float near = exp(-across / (0.2 * metre)) * 0.5 + exp(-across / (1.3 * metre)) * 0.26;
    // Further off it is low light over a rough floor: what stands up takes it.
    float far = across / (2.6 * metre);
    near += 0.1 * worn / (1.0 + far * far);
    // Yellow with soot, then the faint blue of what burns clean (flames.glsl).
    vec3 shine = mix(vec3(0.03, 0.1, 0.36), vec3(0.8, 0.32, 0.07), smoothstep(0.24, 0.8, burn.r));
    light += shine * burn.r * leap * near;
    // The wind of the fire fans some of the grains, and they brighten.
    float grain = noise2(p / (0.028 * metre)) * 0.6 + noise2(p / (0.09 * metre) + 7.0) * 0.6;
    float fanned = 0.88 + 0.24 * noise2(p / (0.4 * metre) + uTime * 1.7);
    light += getHeat(burn.g * grain * fanned * 0.62) * bed * smoothstep(0.32, 0.62, grain);
    soot = max(soot, bed * burn.a);
  }
  return light;
}

void main() {
  vec3 ray = getRay(gl_FragCoord.xy);
  float reach = -uEye.z / min(ray.z, -1e-4);
  vec2 p = (uEye + ray * reach).xy;
  // Its light is spent a few metres off, and stops where the fire does.
  bool isFar = abs(p.y) > 8.0 * uRoad.z || p.x > uBurnLength + 8.0 * uRoad.z;
  if (ray.z > -1e-4 || p.x <= 0.0 || isFar) {
    discard;
  }
  float soot;
  vec3 light = getTracks(p, soot) * smoothstep(0.0, 0.3 * uRoad.z, p.x);
  light *= exp(-max(reach - 900.0, 0.0) / 2400.0);
  float cover = 0.6 * soot * uFire.x;
  vec3 color = vec3(0.024, 0.031, 0.06) * cover + light;
  float bright = min(max(color.r, color.b), 1.0);
  // Its long, dark slopes would show in steps.
  float grit = hash2(gl_FragCoord.xy * 0.713) + hash2(gl_FragCoord.yx * 0.391) - 1.0;
  outColor = max(vec4(color, max(cover, bright)) + vec4(vec3(grit), grit * 0.6) / 255.0 * step(0.004, bright), 0.0);
}
