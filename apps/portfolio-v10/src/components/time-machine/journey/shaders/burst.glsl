// The burst the car is gone in (burst.ts): the cloud's sheet, three blocks of
// cells one above another (tools/render-burst.py), and the jets it throws.
in vec2 vCard;
flat in vec4 vLook;
flat in vec3 vFrom;
in vec3 vPoint;

uniform sampler2D uBurstSheet;
// How brightly it glows from inside.
uniform float uBurst;
// How each metre of the two tracks burns (fire.ts), and how long one is, px.
uniform sampler2D uBurn;
uniform float uBurnLength;

const vec2 BURST_GRID = vec2(5.0, 5.0);

float getBurstCell(vec2 uv, float index, float block) {
  vec2 cell = vec2(mod(index, BURST_GRID.x), floor(index / BURST_GRID.x) + block * BURST_GRID.y);
  return texture(uBurstSheet, (cell + clamp(uv, 0.004, 0.996)) / (BURST_GRID * vec2(1.0, 3.0))).r;
}

vec3 getBurstAt(vec2 uv, float at) {
  vec3 a;
  vec3 b;
  for (int i = 0; i < 3; i += 1) {
    a[i] = getBurstCell(uv, floor(at), float(i));
    b[i] = getBurstCell(uv, min(floor(at) + 1.0, 24.0), float(i));
  }
  return mix(a, b, fract(at));
}

// What the fire gives it, from below and along both tracks.
vec3 getFireLight() {
  float metre = uRoad.z;
  float fed = 0.0;
  for (float i = -1.5; i < 2.0; i += 1.0) {
    float at = (vPoint.x + i * 1.1 * metre) / uBurnLength;
    fed += at > 0.0 ? texture(uBurn, vec2(at, 0.25)).r + texture(uBurn, vec2(at, 0.75)).r : 0.0;
  }
  // It burns past the slice alone.
  fed *= smoothstep(0.0, 0.8 * metre, vPoint.x);
  vec2 off = vPoint.yz / metre;
  float leap = 0.85 + 0.3 * noise2(vec2(vPoint.x / metre, uTime * 7.0));
  return vec3(1.0, 0.4, 0.1) * fed * 0.125 * leap * exp(-max(off.y, 0.0) / 0.9) / (1.0 + dot(off, off) * 0.3);
}

// The light a cloud stands in: the slice's, and in the room the windows'.
vec3 getAir() {
  float metre = uRoad.z;
  vec3 way = vPoint - vec3(0.0, 0.0, 1.3 * metre);
  float near = 1.0 / (1.0 + dot(way, way) / (2.6 * metre * metre));
  vec3 lamp = vec3(0.13, 0.15, 0.19) * mix(1.0, 3.4, smoothstep(-2.5 * metre, 3.0 * metre, vPoint.x * uRoad.x));
  return lamp + ELECTRIC * uSlice.w * near * 0.6 + getFireLight();
}

// The slice stands behind the cloud: where that is thin, its light comes
// through, and lines it.
vec3 getThrough(float thick) {
  float metre = uRoad.z;
  vec3 ray = vPoint - uEye;
  vec3 hit = uEye + ray * (-uEye.x / (abs(ray.x) < 1e-3 ? 1e-3 : ray.x));
  float off = abs(getTear(hit.yz)) * min(uSlice.x, 900.0);
  float thin = smoothstep(0.0, 0.3, thick) * smoothstep(0.95, 0.25, thick);
  return ELECTRIC * uSlice.w * thin * exp(-off / (0.55 * metre)) * step(0.0, hit.z) * 0.9;
}

// White vapour with a flash inside: blown out at its heart, cooler and bluer
// to its edges. `lit` is 0 for the mist it leaves, which only takes light and
// is thin all over; the cloud itself is torn thin, from its edges inwards.
vec4 getBurst(vec2 uv, float at, float weight, float lit) {
  // Finer than the sheet is: it churns on between its texels.
  vec2 churn = vec2(noise2(uv * 26.0 + at * 0.4), noise2(uv * 26.0 + 40.0 - at * 0.4)) - 0.5;
  churn += 0.5 * (vec2(noise2(uv * 61.0 - at * 0.7), noise2(uv * 61.0 + 17.0 + at * 0.7)) - 0.5);
  vec3 seen = getBurstAt(uv + churn * 0.011, at);
  float worn = 1.0 - weight;
  float body = noise2(uv * 5.0 + 3.0 - at * 0.12) * 0.55 + noise2(uv * 12.0 + churn * 1.5 + at * 0.2) * 0.3 + noise2(uv * 27.0 + churn * 2.0) * 0.15;
  vec2 out2 = (uv - vec2(0.5, 0.4)) * vec2(1.7, 2.3);
  float deep = seen.z * (0.35 + 0.65 * body) * (1.0 - 0.45 * min(dot(out2, out2), 1.0));
  float torn = smoothstep(worn * 0.8 - 0.02, worn * 0.8 + 0.06 + 0.5 * worn, deep) * (1.0 - smoothstep(0.55, 1.0, worn));
  weight = mix(weight, torn * mix(1.0, 0.6, worn), lit);
  float cover = min(seen.z * 1.1, 1.0) * weight;
  // Close to the camera it thins out, or its card would show.
  float open = smoothstep(0.5, 2.6, length(uEye - vPoint) / uRoad.z);
  // What stands in front of the flash still lets some of it through.
  float inside = max(seen.x, 0.2 * seen.z) * uBurst * lit;
  vec3 glow = mix(vec3(0.5, 0.6, 1.0), vec3(1.0, 0.99, 0.97), smoothstep(0.05, 0.6, inside)) * inside;
  // Its folds show even against the flash.
  float fold = smoothstep(0.24, 0.58, seen.y / max(seen.z, 0.05));
  glow *= mix(0.45, 2.1, fold);
  // And stay when it is out: deep between them, light on their shoulders.
  vec3 air = getAir() * 1.6 * mix(1.0, mix(0.42, 1.4, fold), lit);
  vec3 color = seen.y * weight * (air + vec3(0.95, 1.0, 1.16) * uBurst * lit) + glow * weight + getThrough(seen.z) * cover;
  return vec4(min(color, vec3(1.0)), max(cover, min(glow.g * weight, 1.0))) * open;
}

// A jet of it: a ragged white streak, thinning to its tip.
vec4 getJet(vec2 card, float strength, float seed) {
  float along = card.y;
  float torn = noise2(vec2(along * 7.0 + seed * 3.1, seed)) * 0.6 + noise2(vec2(along * 19.0, card.x * 3.0 + seed * 7.0)) * 0.4;
  float width = mix(1.0, 0.12, pow(along, 0.8)) * mix(0.65, 1.1, torn);
  float across = abs(card.x - 0.5) * 2.0;
  float body = smoothstep(width, width * 0.25, across);
  body *= smoothstep(1.0, 0.82, along) * smoothstep(0.0, 0.18, along) * mix(0.45, 1.0, torn);
  // The foot stands in the light of the cloud, the tip out of it.
  vec3 lit = mix(vec3(1.0, 0.99, 0.98), vec3(0.72, 0.74, 0.98), along) * mix(1.0, 0.5, along);
  vec3 color = lit * (0.25 + uBurst) + getAir() * 0.5;
  float cover = body * strength;
  // Thin as it is, it adds its light to what is behind it more than it hides.
  return vec4(min(color, vec3(1.0)) * cover, cover * 0.45);
}
