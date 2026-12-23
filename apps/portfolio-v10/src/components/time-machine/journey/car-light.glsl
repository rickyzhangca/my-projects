// What the car's own lamps and conduits give the dark ground it drives on:
// without that it hung in the air. `p` is on the road; `under` is how far
// from under its body that is, metres.
// How far the car goes in a tenth of a second, metres.
uniform float uRush;

float getUnder(vec2 p) {
  vec2 body = abs(p - vec2(uCar.x, 0.0)) / uRoad.z - vec2(1.75, 0.62);
  return length(max(body, 0.0)) + min(max(body.x, body.y), 0.0);
}

vec3 getCarLight(vec2 p, float under) {
  vec2 from = (p - vec2(uCar.x, 0.0)) / uRoad.z - vec2(2.0, 0.0);
  float beams = 0.0;
  for (float side = -1.0; side < 2.0; side += 2.0) {
    // Dipped: a wide, even fan, brightest a car's length ahead.
    float across = (from.y - side * (0.6 + 0.05 * from.x)) / (0.28 + 0.3 * max(from.x, 0.0));
    beams += exp(-across * across);
  }
  beams *= smoothstep(0.1, 2.2, from.x) * exp(-max(from.x, 0.0) / 2.4);
  float spill = exp(-max(under, 0.0) * 1.1) * 0.13 * uCharge.x;
  // Each tail lamp's own light, from under it backwards.
  vec2 tail = vec2(from.x + 4.0, abs(from.y) - 0.44);
  tail *= vec2(tail.x < 0.0 ? 1.1 / (1.0 + 2.2 * uRush) : 4.0, 1.9);
  vec3 red = vec3(1.0, 0.06, 0.03) * exp(-dot(tail, tail)) * 0.2 / (1.0 + 0.35 * uRush);
  return red * uCar.y * uCar.z + (vec3(1.0, 0.95, 0.86) * beams * 0.24 + ELECTRIC * spill) * uCar.y * uCar.z * uRoad.w;
}
