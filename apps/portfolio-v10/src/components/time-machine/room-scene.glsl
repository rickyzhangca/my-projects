// The dark room around the time machine's windows: a polished concrete floor
// that takes the windows' light, and the windows' own thickness. World px, x
// right, y down, z towards the viewer; the windows stand at z = 0. Shared by
// the canvas behind the windows and by the slice the car leaves through.

uniform float uFocal;
// How far off the camera is focused: the dark starts beyond it.
uniform float uReach;
// How lit the present is.
uniform float uPresentLight;
// xy: the first past window's corner, zw: a window's size.
uniform vec4 uRow;
// The present's rectangle, which is the whole desk until it is cropped.
uniform vec4 uPresent;
// x: from one window to the next, y: how many, z: corner radius,
// w: the present's.
uniform vec4 uLayout;
uniform sampler2DArray uPages;
// The floor's slopes, 0.5 where it is level, and how rough it is
// (baked-sheet.ts); it repeats.
uniform sampler2D uFloor;

const float FLOOR_GAP = 104.0;
const float THICKNESS = 26.0;
const float TILE = 760.0;
// How far its picture goes before it repeats, and a finer grain of it.
const float SURFACE = 1330.0;
const float GRAIN = 397.0;
const float STEEP = 0.25;
const float FADE = 2300.0;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

vec4 getRect(float index) {
  return index < 0.5
    ? uPresent
    : vec4(uRow.x + (index - 1.0) * uLayout.x, uRow.yzw);
}

// Its corners are the windows' own squircles (getSquirclePath).
float sdRect(vec2 p, vec4 rect, float radius) {
  vec2 q = abs(p - rect.xy - rect.zw * 0.5) - rect.zw * 0.5 + radius;
  vec2 corner = max(q, 0.0);
  corner *= corner;
  return sqrt(length(corner)) + min(max(q.x, q.y), 0.0) - radius;
}

// The windows' light at a point of their plane, seen through a floor rough
// enough to blur it by `blur` world px.
vec3 getPages(vec2 p, float blur) {
  float middle = floor((p.x - uRow.x) / uLayout.x + 1.0);
  vec3 light = vec3(0.0);
  for (float side = -1.0; side < 1.5; side += 1.0) {
    float index = middle + side;
    if (index < 0.0 || index >= uLayout.y) {
      continue;
    }
    vec4 rect = getRect(index);
    vec2 inside = min(p - rect.xy, rect.xy + rect.zw - p);
    vec2 cover = smoothstep(-blur, blur, inside);
    float lod = log2(max(blur * float(textureSize(uPages, 0).x) / rect.z, 1.0));
    vec2 uv = clamp((p - rect.xy) / rect.zw, 0.0, 1.0);
    vec3 page = textureLod(uPages, vec3(uv, index), lod).rgb;
    light += page * cover.x * cover.y * (index < 0.5 ? uPresentLight : 1.0);
  }
  return light;
}

vec3 getFloor(vec3 eye, vec3 ray, float floorY) {
  float reach = (floorY - eye.y) / ray.y;
  vec3 point = eye + ray * reach;
  if (point.z <= 0.0) {
    return vec3(0.0);
  }
  // Slabs of concrete, polished unevenly, with a hairline joint between. No
  // two of them were trowelled in one go.
  vec2 slab = floor(point.xz / TILE);
  vec2 at = point.xz / SURFACE + vec2(hash(slab), hash(slab + 31.0));
  vec2 steps = point.xz / SURFACE;
  vec3 worn = textureGrad(uFloor, at, dFdx(steps), dFdy(steps)).rgb;
  vec3 grain = texture(uFloor, point.zx / GRAIN).rgb;
  vec2 slope = (worn.xy - 0.5 + 0.35 * (grain.yx - 0.5)) * 2.0 * STEEP;
  float mottle = clamp(worn.z * 0.8 + grain.z * 0.3, 0.0, 1.2);
  float pixel = reach / uFocal;
  vec2 joint = abs(fract(point.xz / TILE) - 0.5) * TILE;
  vec2 line = smoothstep(
    vec2(TILE * 0.5 - 1.5 - pixel * 1.5 / max(ray.y, 0.08)),
    vec2(TILE * 0.5 - 1.0),
    joint
  );
  float joints = max(line.x, line.y);

  // y is down, so the floor faces the other way: each slope tips it.
  vec3 facing = normalize(vec3(slope.x, -1.0, slope.y));
  vec3 bounce = reflect(ray, facing);
  vec3 light = vec3(0.0);
  if (bounce.z < 0.0) {
    float travel = -point.z / bounce.z;
    vec2 hit = (point + bounce * travel).xy;
    float blur = 10.0 + travel * mix(0.022, 0.17, mottle);
    float grazing = pow(1.0 - clamp(ray.y, 0.0, 1.0), 4.0);
    light = getPages(hit, blur) * (0.035 + 0.27 * grazing) * mix(1.3, 0.62, mottle);
  }
  // What the matte part scatters: a soft pool in front of each window.
  vec2 above = vec2(point.x, uRow.y + uRow.w * 0.6);
  float pool = exp(-point.z / 520.0) * smoothstep(0.0, 90.0, point.z);
  light += getPages(above, 380.0) * pool * 0.03 * mix(0.7, 1.3, mottle) * (1.0 + 1.6 * slope.y);
  light *= 1.0 - 0.38 * joints;
  return light * exp(-max(reach * length(ray) - uReach, 0.0) / FADE);
}

// The side of a window the camera can see past its face: the ray misses the
// face but meets the slab behind it.
float getSide(vec3 eye, vec3 ray, out float index) {
  vec2 front = (eye - ray * (eye.z / ray.z)).xy;
  vec2 back = (eye - ray * ((eye.z + THICKNESS) / ray.z)).xy;
  float pixel = max(-eye.z / ray.z / uFocal, 0.01);
  float seen = 0.0;
  float middle = floor((back.x - uRow.x) / uLayout.x + 1.0);
  for (float side = 0.0; side < 1.5; side += 1.0) {
    float candidate = middle + side;
    if (candidate < 0.0 || candidate >= uLayout.y) {
      continue;
    }
    vec4 rect = getRect(candidate);
    float radius = candidate < 0.5 ? uLayout.w : uLayout.z;
    float covered = smoothstep(pixel, -pixel, sdRect(back, rect, radius))
      * smoothstep(-2.0 * pixel, 0.0, sdRect(front, rect, radius));
    if (covered > seen) {
      seen = covered;
      index = candidate;
    }
  }
  return seen;
}

vec3 getSideColor(vec3 eye, float index) {
  float dark = max(length(eye.xy - getRect(index).xy) / 9000.0, 0.0);
  return mix(vec3(0.30, 0.31, 0.34), vec3(0.09, 0.10, 0.12), min(dark * 2.0, 1.0));
}

float getFloorY() {
  return uRow.y + uRow.w + FLOOR_GAP;
}
