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
// Places up a window that its reflection is drawn out from.
const float RISES = 9.0;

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

// The windows' light at a point of their plane, seen through a surface rough
// enough to blur it by `blur` world px across, and to draw it from as far as
// `rise` above it.
vec3 getPages(vec2 p, float blur, float rise) {
  float middle = floor((p.x - uRow.x) / uLayout.x + 1.0);
  float apart = rise / RISES;
  float soft = max(blur, apart);
  vec3 light = vec3(0.0);
  for (float side = -1.0; side < 1.5; side += 1.0) {
    float index = middle + side;
    if (index < 0.0 || index >= uLayout.y) {
      continue;
    }
    vec4 rect = getRect(index);
    float across = smoothstep(
      -blur,
      blur,
      min(p.x - rect.x, rect.x + rect.z - p.x)
    );
    if (across <= 0.0) {
      continue;
    }
    float lod = log2(max(max(blur, apart * 0.6) * float(textureSize(uPages, 0).x) / rect.z, 1.0));
    vec3 page = vec3(0.0);
    float sum = 0.0;
    for (float tap = 0.0; tap < RISES; tap += 1.0) {
      float weight = exp(-2.2 * tap / RISES);
      float y = p.y - tap * apart;
      vec2 uv = clamp((vec2(p.x, y) - rect.xy) / rect.zw, 0.0, 1.0);
      page += textureLod(uPages, vec3(uv, index), lod).rgb * weight
        * smoothstep(-soft, soft, min(y - rect.y, rect.y + rect.w - y));
      sum += weight;
      if (rise <= 0.0) {
        break;
      }
    }
    light += page / sum * across * (index < 0.5 ? uPresentLight : 1.0);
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
    // Seen this low, a rough floor draws what it mirrors out towards the
    // viewer and hardly across: colours stay apart, as lights on a wet road.
    float blur = 8.0 + travel * mix(0.016, 0.065, mottle);
    float rise = travel * mix(0.35, 0.75, mottle);
    float grazing = pow(1.0 - clamp(ray.y, 0.0, 1.0), 4.0);
    light = getPages(hit, blur, rise) * (0.11 + 0.92 * grazing) * mix(1.3, 0.62, mottle);
    // As an eye used to the dark sees it: a night desk still shows its
    // colours on the floor, and a white page does not glare.
    float bright = dot(light, vec3(0.2126, 0.7152, 0.0722));
    light = max(mix(vec3(bright), light, 1.3), 0.0) / (1.0 + 2.9 * bright);
  }
  // What the matte part scatters: a soft pool in front of each window.
  vec2 above = vec2(point.x, uRow.y + uRow.w * 0.6);
  float pool = exp(-point.z / 520.0) * smoothstep(0.0, 90.0, point.z);
  light += getPages(above, 380.0, 0.0) * pool * 0.03 * mix(0.7, 1.3, mottle) * (1.0 + 1.6 * slope.y);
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
