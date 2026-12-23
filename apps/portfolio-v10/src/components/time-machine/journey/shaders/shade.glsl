// The shadows the desk's items throw, away from the light that boils ahead of
// the car, the slice and the burst: they swing round as the light goes by.
uniform vec4 uDesk;
// y: the light ahead of the car.
uniform vec2 uFire;
// How brightly the burst lights the ground.
uniform float uBurst;

in vec3 vPoint;
in vec2 vOwn;
flat in vec4 vBox;
flat in vec4 vTurn;

out vec4 outColor;

const float REACH = 1.7;

float getPool(vec2 from, float size) {
  return 1.0 / (1.0 + dot(from, from) / (size * size));
}

// How much of a light the item hides: where the way to it leaves the item's
// height, it is inside its outline. A big light, or a tall item, blurs it.
float getHidden(vec3 light, float size) {
  vec2 desk = vec2(uDesk.x - light.x, light.y + uDesk.y) - vBox.xy;
  vec2 from = vec2(dot(desk, vTurn.xy), dot(desk, vec2(-vTurn.y, vTurn.x)));
  float up = min(vTurn.w / max(light.z - vPoint.z, 1.0), 0.8);
  vec2 at = abs(mix(vOwn, from, up)) - vBox.zw + vTurn.z;
  float off = length(max(at, 0.0)) + min(max(at.x, at.y), 0.0) - vTurn.z;
  float blur = size * up + 0.8;
  return smoothstep(blur, -blur, off);
}

void main() {
  float metre = uRoad.z;
  vec2 p = vPoint.xy;
  // As bright as ground.glsl has them.
  float orb = getPool(p - vec2(uCharge.y, 0.0), 1.3 * metre) * uFire.y;
  float slice = getPool(p, 1.7 * metre) * uSlice.w;
  float burst = getPool(p + vec2(1.2 * metre, 0.0), 2.5 * metre) * uBurst * 1.5;
  float hidden = orb * getHidden(vec3(uCharge.y, 0.0, 0.62 * metre), 0.25 * metre);
  hidden += slice * getHidden(vec3(0.0, 0.0, metre), 0.6 * metre);
  hidden += burst * getHidden(vec3(-1.2 * metre, 0.0, 1.5 * metre), 0.9 * metre);
  // What is left is the light of the others, and what little the desk has.
  float shade = 0.9 * hidden / (orb + slice + burst + 0.16);
  vec2 past = max(abs(vOwn) - vBox.zw, 0.0) / (REACH * metre);
  shade *= smoothstep(1.0, 0.5, length(past)) * uRoad.w;
  // A single sheet lies too close for much of one.
  shade *= mix(0.4, 1.0, smoothstep(1.0, 8.0, vTurn.w));
  outColor = vec4(0.0, 0.0, 0.0, shade);
}
