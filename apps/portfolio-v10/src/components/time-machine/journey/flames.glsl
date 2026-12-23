// How fire goes out. Well fed, it is full of soot, and what glows yellow is
// that: hot at the foot, orange and red where it cools. As the fuel thins out
// there is air enough for all of it, no soot is left to glow, and what burns
// on is the blue of the flame itself: low, thin and nearly clear.
uniform sampler2D uSheet;
// How each stretch of the two tracks burns (fire.ts).
uniform sampler2D uBurn;
uniform float uBurnLength;
uniform float uMirror;
// x: how much of the fire's light is left before it all ends.
uniform vec2 uFire;

in vec2 vAt;
flat in vec2 vSheet;
in vec3 vPoint;

out vec4 outColor;

// tools/render-flames.py: the stretch that repeats; each fire's height and
// how far up its picture the ground lies, metres; frames across, and in all.
const float LENGTH = 3.2;
const vec2 HIGH = vec2(1.0, 0.5);
const float BASE = 0.1;
const vec2 GRID = vec2(4.0, 9.0);
const float FPS = 24.0;

// One frame of a fire: x along the road in stretches, y up from the ground in
// metres. `isLean` picks the lower rows.
float getFrame(vec2 at, float index, bool isLean) {
  vec2 size = vec2(textureSize(uSheet, 0));
  float high = isLean ? HIGH.y : HIGH.x;
  float up = (at.y + BASE) / high;
  if (up > 0.995) {
    return 0.0;
  }
  vec2 cell = vec2(mod(index, GRID.x), floor(index / GRID.x));
  float x = clamp(fract(at.x), 0.5 * GRID.x / size.x, 1.0 - 0.5 * GRID.x / size.x);
  // In rows of a rich frame's height, from the top of the sheet.
  float row = cell.y * high + high * (1.0 - up);
  row += isLean ? GRID.y * HIGH.x : 0.0;
  return textureLod(uSheet, vec2((cell.x + x) / GRID.x, row / (GRID.y * (HIGH.x + HIGH.y))), 0.0).r;
}

float getFire(vec2 at, float time, bool isLean) {
  float count = GRID.x * GRID.y;
  float now = mod(time * FPS, count);
  float from = floor(now);
  return mix(getFrame(at, from, isLean), getFrame(at, mod(from + 1.0, count), isLean), fract(now));
}

void main() {
  float metre = uRoad.z;
  if (uMirror < 0.0 && uRoad.y < 0.5) {
    // The floor that shows it begins past the slice.
    vec3 ray = vPoint - uEye;
    if (uEye.x - ray.x * uEye.z / min(ray.z, -1e-3) < 0.0) {
      discard;
    }
  }
  float seed = vSheet.y * 5.3 + vSheet.x * 2.1 + 11.0;
  // A stretch does not end where the next begins: it draws on its neighbours.
  vec2 spot = vec2(vPoint.x / uBurnLength, 0.5 + 0.25 * vSheet.x);
  float stretch = 0.9 / float(textureSize(uBurn, 0).x);
  float even = 0.5 * texture(uBurn, spot).r + 0.25 * (texture(uBurn, spot - vec2(stretch, 0.0)).r + texture(uBurn, spot + vec2(stretch, 0.0)).r);
  // Not every flame of a stretch runs dry at once.
  float uneven = noise2(vec2(vAt.x * 2.3, seed)) - 0.5;
  float fed = even * (1.0 + 0.7 * uneven);
  if (fed < 0.015) {
    discard;
  }
  float soot = smoothstep(0.24, 0.8, fed);
  vec2 at = vAt;
  if (uMirror < 0.0) {
    // The polish is not flat: what stands in it wavers.
    at.x += (noise2(vPoint.xy / (0.16 * metre)) - 0.5) * 0.3 * at.y;
  }
  // Each sheet repeats after its own length, so together they hardly do.
  float along = at.x / (LENGTH * (1.0 + 0.23 * vSheet.y)) + seed * 0.37;
  float lean_ = 0.16 * (noise2(vec2(vAt.x * 0.7, uTime * 0.9 + seed)) - 0.5) * at.y;
  float tall = mix(0.3, 1.15, smoothstep(0.2, 0.95, fed)) * (0.85 + 0.45 * noise2(vec2(vAt.x * 0.9, seed + 3.0)));
  float time = uTime * (1.0 + 0.08 * vSheet.y) + seed * 0.61;

  float rich = soot > 0.0 ? getFire(vec2(along + lean_, at.y / tall), time, false) : 0.0;
  float clean = soot < 1.0 ? getFire(vec2(along + lean_, at.y / (0.85 + 0.9 * fed)), time * 0.8, true) : 0.0;
  // It burns away from its edges as it rises: tips, not a curtain's hem.
  float lick = noise2(vec2(at.x * 9.0 + seed * 3.0, at.y * 4.0 - uTime * 5.5));
  rich = max(rich - smoothstep(0.02, 0.75, at.y / tall) * (0.25 + 0.75 * lick), 0.0) * 1.25;
  // Starved it is cooler as well as smaller, and its tips have had time to
  // cool: they go from yellow by orange to red.
  float hot = rich * mix(0.5, 0.98, soot) * mix(1.08, 0.62, smoothstep(0.05, 0.6, at.y));
  vec3 color = getHeat(hot) * smoothstep(0.04, 0.4, hot) * vec3(0.95, 0.85, 0.7) * smoothstep(0.0, 0.35, soot);
  float blue = min(1.35 * clean, 1.0) * (1.0 - soot * soot) * smoothstep(0.015, 0.14, fed);
  color += mix(vec3(0.02, 0.2, 0.62), vec3(0.36, 0.7, 1.0), blue * blue) * blue * 0.88;
  // Where the fuel leaves the ground, even a rich flame is blue.
  color += vec3(0.02, 0.07, 0.36) * smoothstep(0.1, 0.5, rich) * smoothstep(0.1, 0.0, at.y);

  // Three sheets are one fire.
  color *= 0.62;
  float cover = min(max(color.r, color.b), 1.0) * mix(0.35, 0.8, soot);
  float strength = uFire.x * smoothstep(0.0, 0.12, vAt.x);
  strength *= exp(-max(length(uEye - vPoint) - 1700.0, 0.0) / 2200.0);
  if (uMirror < 0.0) {
    strength *= 0.75 * exp(-vAt.y * 2.2);
  }
  outColor = vec4(min(color, 1.0), cover) * strength;
}
