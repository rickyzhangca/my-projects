// The car's own steel: in the studio its photo was shot in, then lit by the
// slice, its own conduits, the fire and the windows it drives by.
in vec3 vPoint;
in vec3 vNormal;
// How open it lies to the sky, 0 to 1.
in float vOpen;
in vec2 vAtlas;
// How the desk's light has the car, beside that studio's.
flat in vec3 vTone;
in vec3 vSurface;
in vec3 vBody;

uniform vec3 uRoomOrigin;
uniform mat3 uRoomAxes;
uniform vec2 uFire;
// The model as it was before it was thinned out: its colour, and which way it
// faces (tools/bake-timecar-mesh.py).
uniform sampler2D uPaint;
uniform sampler2D uFacing;

out vec4 outColor;

// A soft box towards `at`, `size` across, as the photo's studio has them
// (tools/render-timecar-scene.js): spread as wide as the surface is rough,
// and as much dimmer.
float getBox(vec3 ray, vec3 at, vec2 size, float soft) {
  vec3 to = normalize(at);
  vec3 side = normalize(cross(to, vec3(0.0, 0.2, 1.0)));
  vec3 rise = cross(side, to);
  vec2 p = vec2(dot(ray, side), dot(ray, rise)) / max(dot(ray, to), 1e-2) * length(at);
  vec2 edge = 0.5 * (tanh((size - p) / soft) + tanh((size + p) / soft));
  return dot(ray, to) > 0.0 ? edge.x * edge.y : 0.0;
}

vec3 getStudio(vec3 ray, float rough) {
  float soft = 0.1 + rough * 2.6;
  float light = mix(0.12, 0.3, smoothstep(-0.25 - rough, 0.1 + rough, ray.z));
  // Wider than it was, or the bonnet goes dark as soon as the view tilts.
  light += 0.85 * getBox(ray, vec3(1.0, -2.5, 4.5), vec2(5.0, 3.6), soft);
  light += 2.2 * getBox(ray, vec3(0.0, 3.6, 2.2), vec2(2.5, 0.3), soft);
  light += 0.7 * getBox(ray, vec3(4.5, 0.0, 2.5), vec2(0.3, 2.0), soft);
  light += 0.7 * getBox(ray, vec3(-4.5, 0.0, 2.5), vec2(0.3, 2.0), soft);
  return vec3(light) * vec3(1.0, 0.985, 0.96);
}

// The room has only its windows to light it.
vec3 getWindows(vec3 ray, float rough) {
  vec3 point = uRoomOrigin + uRoomAxes * vPoint;
  vec3 out_ = uRoomAxes * ray;
  vec3 light = vec3(0.012, 0.014, 0.02);
  if (out_.z < -1e-3) {
    float travel = -point.z / out_.z;
    vec2 hit = (point + out_ * travel).xy;
    if (hit.y < getFloorY()) {
      light += getPages(hit, 8.0 + travel * (0.04 + rough * 0.8), 0.0) * 0.95 * exp(-travel / 5200.0);
    }
  }
  return light;
}

// The photo's film: three.js's ACES, at the exposure it was taken with.
vec3 toScreen(vec3 color) {
  const mat3 IN = mat3(0.59719, 0.076, 0.0284, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
  const mat3 OUT = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
  vec3 v = IN * (color * 1.5 / 0.6);
  v = (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.4329510) + 0.238081);
  return pow(clamp(OUT * v, 0.0, 1.0), vec3(1.0 / 2.2));
}

void main() {
  if (!isSeen(vPoint)) {
    discard;
  }
  bool inRoom = isInRoom(vPoint.x);
  if (uPose.w < 0.0 && !inRoom) {
    discard;
  }
  // Leaving, the slice takes it: it goes in and does not come out.
  float past = vPoint.x + 5.0 * (noise2(vec2(vPoint.y * 0.12, uTime * 30.0)) - 0.5);
  if (uRoad.x > 0.0 && past > 0.0) {
    discard;
  }
  vec3 normal = normalize(vNormal);
  vec3 paint = texture(uPaint, vAtlas).rgb;
  vec3 facing_ = texture(uFacing, vAtlas).rgb * 2.0 - 1.0;
  if (dot(facing_, facing_) > 0.3) {
    normal = normalize(facing_) * vec3(1.0, 1.0, uPose.w);
  }
  int kind = int(vSurface.z + 0.5);
  bool isGlass = kind >= 16;
  int glow = kind & 15;
  float metal = vSurface.x;
  float rough = vSurface.y;
  float ao = vOpen;
  vec3 base = pow(paint, vec3(2.2));
  float onWheel = 0.0;
  if (glow == 5) {
    Wheel wheel = getWheel(vBody);
    onWheel = wheel.share;
    normal = normalize(mix(normal, wheel.normal * vec3(1.0, 1.0, uPose.w), onWheel));
    // Its own shade is in its colour, but not the arch's over it.
    ao = mix(ao, 0.5 + 0.5 * ao, onWheel);
    base = mix(base, vec3(pow(wheel.color, 2.2)), onWheel);
    metal = mix(metal, 0.88 * (1.0 - wheel.rubber), onWheel);
    rough = mix(rough, mix(0.3, 0.8, wheel.rubber), onWheel);
  }
  vec3 photo = vec3(0.0, uPose.y, uPose.x);
  vec3 view = normalize(mix(photo, normalize(uEye - vPoint), uCar.z));
  if (dot(normal, view) < 0.0) {
    normal = normalize(normal - 1.02 * dot(normal, view) * view);
  }
  vec3 ray = reflect(-view, normal);

  vec3 lamps = inRoom ? vec3(0.0) : vTone * (1.0 - 0.8 * uRoad.w);
  vec3 gloss = getStudio(ray, rough) * lamps;
  vec3 matte = getStudio(normal, 1.0) * lamps * 0.8;
  if (inRoom) {
    gloss += getWindows(ray, rough);
    matte += getWindows(normal, 0.8) * 0.8;
  }
  // The slice, and the light ahead.
  vec3 toSlice = vec3(-vPoint.x, -vPoint.y, 0.9 * uRoad.z - vPoint.z);
  float near = 1.0 / (1.0 + dot(toSlice, toSlice) / (9.0 * uRoad.z * uRoad.z));
  toSlice = normalize(toSlice);
  vec3 electric = ELECTRIC * uSlice.w * near;
  gloss += electric * 3.4 * pow(max(dot(ray, toSlice), 0.0), mix(60.0, 5.0, rough));
  matte += electric * 1.3 * max(dot(normal, toSlice), 0.0);
  vec3 toOrb = normalize(vec3((uCharge.y - uCar.x) / uRoad.z, 0.0, 0.6) - vBody);
  gloss += ELECTRIC * uFire.y * 2.6 * pow(max(dot(ray, toOrb), 0.0), mix(40.0, 4.0, rough));
  matte += ELECTRIC * uFire.y * 0.9 * max(dot(normal, toOrb), 0.0);

  float facing = pow(1.0 - max(dot(normal, view), 0.0), 5.0);
  vec3 mirror = mix(vec3(0.04), base, metal);
  mirror = mix(mirror, vec3(1.0), facing * (1.0 - rough) * 0.7);
  // The photo has no occlusion; seen from the side the car needs some.
  float cavity = mix(ao, 1.0, mix(0.75, 0.35, uCar.z));
  vec3 color = gloss * mirror * cavity + matte * base * (1.0 - metal) * cavity;
  float power = mix(0.12, 1.0, uCar.z);
  if (glow == 1) {
    // Brightest where its lens is ribbed.
    color += vec3(1.0, 0.03, 0.015) * (0.7 + 1.6 * paint.r) * power;
  } else if (glow == 2) {
    color += vec3(1.0, 0.93, 0.8) * (vBody.x > 0.0 ? 1.8 : 0.25) * power;
  }
  // The cyan conduits and coils carry the charge (their tubes: tubes.glsl),
  // and the steel round them takes their light.
  float conduit = smoothstep(0.05, 0.16, paint.b - paint.r);
  float nose = (vBody.x - 2.1) / 0.42;
  float hoop = (vBody.x + 0.76) / 0.3;
  float sill = (vBody.z - 0.45) / 0.3;
  float wash = 0.9 / (1.0 + nose * nose) + 0.55 * smoothstep(0.6, 0.9, vBody.z) / (1.0 + hoop * hoop);
  wash += 0.16 * smoothstep(0.6, 0.8, abs(vBody.y)) / (1.0 + sill * sill);
  float pulse = 0.8 + 0.3 * sin(vBody.x * 4.0 + uTime * 22.0);
  color += ELECTRIC * (conduit * 2.2 * pulse + wash * (0.12 + mirror)) * uCharge.x;
  if (uCar.w > 0.0) {
    float grain = noise2(vBody.xy * 9.0 + vBody.z * 5.0) * 0.6 + noise2(vBody.xz * 31.0) * 0.4;
    // Thick where it settles, thin on the sides; the paint shows through.
    // Flat on the desk again it is as white as its photo is there.
    float ice = uCar.w * smoothstep(mix(0.0, 0.35, uCar.z), mix(0.7, 0.95, uCar.z), grain * 0.75 + normal.z * 0.35);
    vec3 rime = (matte * mix(1.3, 0.7, uCar.z) + 0.03) * vec3(0.78, 0.89, 1.0) * mix(0.55, 1.0, ao);
    color = mix(color, rime, ice * (isGlass ? 0.45 * uCar.z : mix(0.8, 0.42, uCar.z)));
  }

  float distance_ = length(uEye - vPoint);
  float fade = exp(-max(distance_ - 1500.0, 0.0) / 1500.0);
  if (!inRoom) {
    fade = mix(1.0, fade, uRoad.w);
  }
  float share = uCar.y;
  if (uPose.w < 0.0) {
    share *= 0.3 * exp(vPoint.z / (0.9 * uRoad.z));
  }
  if (uRoad.x > 0.0) {
    float burn = exp(past / (0.09 * uRoad.z)) * uSlice.w;
    color += mix(ELECTRIC, vec3(1.0), burn) * burn * 2.4;
  }
  vec4 seen = vec4(toScreen(color) * fade, 1.0);
  if (isGlass) {
    // Clear, but for what it mirrors.
    seen = vec4(toScreen(gloss) * fade, 1.0) * (0.05 + 0.7 * facing);
  }
  if (uWorn.x > 0.0 && uPose.w > 0.0) {
    // Seen from where the photo was, all there is to see is in it.
    // The cabin wears what was seen of it, and its windows nothing.
    float square = smoothstep(0.12, 0.0, uCar.z);
    float worn = isGlass ? square : max(getWitness(normalize(vNormal)), square);
    // The picture's wheels stand still.
    worn *= 1.0 - onWheel * smoothstep(0.1, 0.5, uCar.z);
    seen = mix(seen, getPicture() * vec4(vec3(fade), 1.0), worn * uWorn.x);
  }
  outColor = seen * share * (inRoom ? smoothstep(0.0, 0.25, fade) : 1.0);
}
