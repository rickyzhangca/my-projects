// What the car's passage does to the ground: the desk goes dark round it,
// and it takes the light of the slice, the charge and the fire. Over the
// room's floor it is only the light and the car's shadow.
// Where the road's zero lies on the desk, and the desk's size, px.
uniform vec4 uDesk;
// What dims the desk, where each ends (left, top, right, bottom) and its tone
// there (desk-covers.ts).
uniform vec4 uRoomBox;
uniform vec4 uRoomTone;
uniform vec4 uShadeBox;
uniform vec4 uShadeTone;
// See car-picture.glsl.
uniform vec2 uWorn;
// y: the light ahead of the car.
uniform vec2 uFire;
// How far the car goes in a tenth of a second, metres.
uniform float uRush;
// How brightly the burst lights the ground.
uniform float uBurst;

out vec4 outColor;

// How much of a cover is missing at a point of the desk: all of it past its
// box, whose own edges fade out over this much of it.
const float FADE = 0.04;
float getMissing(vec2 desk, vec4 box) {
  vec2 at = (desk - box.xy) / max(box.zw - box.xy, 1.0);
  vec2 kept = clamp(min(at, 1.0 - at) / FADE, 0.0, 1.0);
  return 1.0 - kept.x * kept.y;
}

float getPool(vec2 from, float size) {
  return 1.0 / (1.0 + dot(from, from) / (size * size));
}

// Whether the slice will cover this px whole (slice.glsl).
bool isCovered(vec3 ray) {
  float reach = -uEye.x / ray.x;
  if (uSlice.z < 0.2 || uRoad.y > 0.5 || reach <= 0.0) {
    return false;
  }
  vec3 hit = uEye + ray * reach;
  float pixel = 2.0 * reach / uLens;
  return hit.z > pixel && getTear(hit.yz) * max(uSlice.x, 1.0) > pixel;
}

void main() {
  vec3 ray = getRay(gl_FragCoord.xy);
  if (isCovered(ray)) {
    discard;
  }
  bool inRoom = uRoad.y > 0.5 ? uRoad.x > 0.0 : uRoad.x < 0.0;
  float dark = inRoom ? 0.0 : uRoad.w;
  float cover = dark;
  vec3 light = vec3(0.0);
  // What of the desk's own dimming is missing past the page.
  vec4 dim = vec4(0.0);
  if (ray.z < -1e-4) {
    float reach = -uEye.z / ray.z;
    vec2 p = (uEye + ray * reach).xy;
    float metre = uRoad.z;
    // What the car does to the ground stays on its own side of the slice.
    float here = uRoad.y > 0.5 || uSlice.z <= 0.0 ? 1.0 : smoothstep(4.0, -4.0, p.x);
    vec2 car = p - vec2(uCar.x, 0.0);
    float lamps = getPool(car - vec2(3.4 * metre, 0.0), 1.6 * metre);
    float slice = getPool(p, 1.7 * metre) * uSlice.w;
    float orb = getPool(p - vec2(uCharge.y, 0.0), 1.3 * metre) * uFire.y;
    if (!inRoom) {
      float fog = 1.0 - exp(-max(reach - 700.0, 0.0) / 1500.0);
      vec2 desk = vec2(uDesk.x - p.x, uDesk.y + p.y);
      vec2 edge = min(desk, uDesk.zw - desk);
      float inside = min(edge.x, edge.y);
      dim = uRoomTone * getMissing(desk, uRoomBox);
      vec4 shade = uShadeTone * getMissing(desk, uShadeBox);
      dim = shade + dim * (1.0 - shade.a);
      float off = smoothstep(0.0, -1400.0, inside);
      cover = 0.9 - 0.3 * lamps * uCar.y - 0.55 * min(slice + orb, 1.0);
      cover -= 0.42 * uBurst * getPool(p, 2.2 * metre);
      cover = dark * mix(cover, 1.0, max(fog, off * dark));
    }
    vec2 body = abs(car) / metre - vec2(1.75, 0.62);
    float under = length(max(body, 0.0)) + min(max(body.x, body.y), 0.0);
    float shadow = smoothstep(0.42, -0.3, under) * 0.72 * uCar.y * here;
    // The desk's own car, still under it, has its own shadow and glow.
    shadow *= 1.0 - uWorn.y;
    here *= 1.0 - uWorn.y;
    cover = 1.0 - (1.0 - cover) * (1.0 - shadow * smoothstep(0.0, 1.0, uCar.z + 0.35));
    light += ELECTRIC * (slice * 0.4 + orb * 0.42);
    // The conduits' glow under the sills, and the tail lamps behind.
    light += ELECTRIC * exp(-max(under, 0.0) * 4.0) * 0.2 * uCar.y * uCharge.x * here;
    // Each tail lamp's own light, from under it backwards.
    vec2 tail = vec2(car.x / metre + 2.0, abs(car.y) / metre - 0.44);
    float back = tail.x < 0.0 ? 1.1 / (1.0 + 2.2 * uRush) : 4.0;
    light += vec3(1.0, 0.06, 0.03) * exp(-dot(tail * vec2(back, 1.9), tail * vec2(back, 1.9))) * 0.2 / (1.0 + 0.35 * uRush) * uCar.y * uCar.z * here;
    light += getContact(p, ray);
    light += vec3(0.78, 0.86, 1.0) * uBurst * getPool(p + vec2(1.2 * metre, 0.0), 2.5 * metre) * 0.8;
    light *= exp(-max(reach - 900.0, 0.0) / 2400.0);
  }
  vec4 ground = vec4(vec3(0.024, 0.031, 0.06) * cover + light, cover);
  ground += dim * (1.0 - cover);
  ground.a = max(ground.a, min(max(light.r, light.b), 1.0));
  // Its long, dark slopes would show in steps.
  float grit = hash2(gl_FragCoord.xy * 0.713) + hash2(gl_FragCoord.yx * 0.391) - 1.0;
  outColor = max(ground + vec4(vec3(grit), grit * 0.6) / 255.0 * step(0.004, ground.a), 0.0);
}
