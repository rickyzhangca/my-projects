// The road the car drives (track.ts): x along it, y to the car's left, z up,
// px. The time slice stands across it at x = 0, between the desk and the room.
uniform vec2 uViewport;
uniform float uDensity;
uniform float uTime;
uniform vec3 uEye;
uniform mat3 uAxes;
uniform float uLens;
// The slice: half its width and height, px; how open; how bright.
uniform vec4 uSlice;
// x: 1 when the room lies past the slice, -1 when the desk does;
// y: 1 once the camera is through; z: px a metre; w: how dark the desk is.
uniform vec4 uRoad;
// x: the car's middle, y: how much of it shows, z: its depth, w: its frost.
uniform vec4 uCar;
// x: how much charge the conduits carry, y: where the light ahead is.
uniform vec2 uCharge;

float hash2(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
    mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

vec3 getRay(vec2 fragment) {
  vec2 screen = vec2(fragment.x, 0.0) / uDensity;
  screen.y = uViewport.y - fragment.y / uDensity;
  return normalize(uAxes * vec3((screen - uViewport * 0.5) / uLens, 1.0));
}

// Where a point across the road lies from the tear's middle, by its size. It
// gives way about the road, not up from it.
vec2 getTearPlace(vec2 p) {
  vec2 size = max(uSlice.xy, vec2(0.5));
  return vec2(p.x, p.y - min(size.y * 0.86, 1.5 * uRoad.z)) / size;
}

// How far inside the tear a point across the road is: 0 on its edge, 1 at
// its heart, negative outside. Its edge shivers.
float getTear(vec2 p) {
  vec2 q = getTearPlace(p);
  float around = atan(q.y, q.x);
  float shiver = noise2(vec2(around * 5.0, uTime * 14.0)) - 0.5;
  shiver += 0.5 * (noise2(vec2(around * 17.0, -uTime * 23.0)) - 0.5);
  return 1.0 - length(q) + shiver * 0.16;
}

// Whether a point of the road can be seen: what is past the slice shows only
// through it, until the camera has gone through too.
bool isSeen(vec3 p) {
  if (uRoad.y > 0.5 || p.x < 0.0) {
    return uRoad.y < 0.5 || p.x > 0.0;
  }
  vec3 ray = p - uEye;
  vec3 hit = uEye + ray * (-uEye.x / ray.x);
  return uSlice.z > 0.0 && getTear(hit.yz) > 0.0;
}

bool isInRoom(float at) {
  return at * uRoad.x > 0.0;
}

vec4 project(vec3 p) {
  vec3 seen = (p - uEye) * uAxes;
  const float NEAR = 12.0;
  const float FAR = 24000.0;
  return vec4(
    seen.x * 2.0 * uLens / uViewport.x,
    -seen.y * 2.0 * uLens / uViewport.y,
    (seen.z * (FAR + NEAR) - 2.0 * FAR * NEAR) / (FAR - NEAR),
    seen.z
  );
}

const vec3 ELECTRIC = vec3(0.42, 0.72, 1.0);

// What something hot gives off: from the last dull red, by orange, to a warm
// white. Red comes first and goes last, as it does in a fire.
vec3 getHeat(float hot) {
  vec3 light = pow(vec3(clamp(hot, 0.0, 1.0)), vec3(1.3, 2.7, 5.0));
  return 1.0 - exp(-light * vec3(4.2, 2.9, 1.5));
}

// White-hot along the tear's edge, electric blue off it; `blur` is how far
// off, px, the hot line reaches.
vec3 getRim(float off, float blur) {
  float heat = exp(-off / blur) * 1.6 + exp(-off / (blur * 5.0)) * 0.5;
  return mix(ELECTRIC, vec3(1.0), min(heat, 1.0)) * heat;
}
