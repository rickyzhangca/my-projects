// The sides of the desk's items. The desk's page draws their tops, and the
// ground's dark (ground.glsl) falls on them after this as it does on those.
uniform vec3 uDeskColor;
uniform vec2 uItems;
// y: the light ahead of the car.
uniform vec2 uFire;
// How brightly the burst lights them.
uniform float uBurst;

in vec3 vPoint;
in vec3 vStock;
in vec3 vNormal;
in vec3 vSide;

out vec4 outColor;

float getLeaves(float up, float count) {
  float at = up * count + 0.3 * noise2(vec2(vSide.x * 0.012, 3.0));
  float line = smoothstep(0.55, 1.0, abs(fract(at) - 0.5) * 2.0);
  // Leaves thinner than a pixel are one even tone.
  return 1.0 - 0.26 * mix(line, 0.22, smoothstep(0.3, 0.7, fwidth(up) * count));
}

// What the light coming from a point over the road gives a side.
float getLit(vec3 from, float size) {
  vec3 way = from - vPoint;
  return max(dot(normalize(way), vNormal), 0.0) / (1.0 + dot(way, way) / (size * size));
}

void main() {
  float up = vSide.y;
  vec3 stock = vStock;
  float shade = mix(0.7, 0.92, up);
  if (vSide.z > 2.5) {
    // A bag's side is round: light on its shoulder, a seam along its foot.
    float round_ = sin(up * 3.0);
    shade = mix(0.42, 0.95, round_) - 0.1 * noise2(vec2(vSide.x * 0.08, up * 3.0));
  } else if (vSide.z > 1.5) {
    stock *= getLeaves(up, 5.0);
  } else if (vSide.z > 0.5) {
    // Paper between two covers, set back into their shadow.
    float inside = smoothstep(0.17, 0.2, up) * smoothstep(0.83, 0.8, up);
    vec3 leaves = vec3(0.86, 0.85, 0.83) * getLeaves(up, 7.0) * mix(0.72, 1.05, smoothstep(0.85, 0.35, up));
    stock = mix(stock * 1.12, leaves, inside);
  }
  shade *= 0.9 + 0.1 * vNormal.y;
  float bright = dot(uDeskColor, vec3(0.3, 0.5, 0.2));
  vec3 color = stock * shade * (0.34 * uItems.y + 0.66 * bright);
  float metre = uRoad.z;
  float orb = getLit(vec3(uCharge.y, 0.0, 0.62 * metre), 2.2 * metre) * uFire.y;
  float slice = getLit(vec3(0.0, 0.0, metre), 3.0 * metre) * uSlice.w;
  color += stock * ELECTRIC * (orb + slice);
  color += stock * vec3(0.8, 0.88, 1.0) * getLit(vec3(-1.2 * metre, 0.0, 1.4 * metre), 4.4 * metre) * 1.3 * uBurst;
  outColor = vec4(color, 1.0);
}
