// The charge on the parked car (tube-light.glsl), over its photo: its tubes,
// their light thrown back by the steel and spilling over the desk, its lamps,
// and the rest of the car gone dim with the room.
uniform vec2 uSize;
uniform float uMargin;
// Every tube's points in a row: x, y, its tube and its group.
uniform vec4 uTubes[TUBE_COUNT];
uniform sampler2D uPhoto;
uniform float uTime;
// x: charge, z: its headlamps, w: its tail lamps.
uniform vec4 uCharge;
// The room's dark on it (room-dark.glsl); none while that lies over it.
uniform vec3 uRoom;
// x: how hard it drives, 0 parked; y: what the bolts landing in it add.
uniform vec2 uDrive;

in vec2 vAt;
out vec4 outColor;

vec2 getNearest(vec2 p, vec2 from, vec2 to) {
  vec2 way = to - from;
  return from + way * clamp(dot(p - from, way) / dot(way, way), 0.0, 1.0);
}

void main() {
  vec2 p = vAt;
  float level = uCharge.x;
  vec2 uv = p / uSize;
  // Read everywhere, then cut: read only inside, its edge would come from a
  // far coarser copy of it, as a thin line.
  vec4 photo = texture(uPhoto, uv);
  photo *= step(0.0, min(min(uv.x, uv.y), min(1.0 - uv.x, 1.0 - uv.y)));

  vec2 glow = vec2(0.0);
  float wash = 0.0;
  if (level > 0.0) {
    float far[4] = float[4](1e3, 1e3, 1e3, 1e3);
    vec2 at[4] = vec2[4](vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0));
    for (int i = 0; i < TUBE_COUNT - 1; i += 1) {
      if (uTubes[i].z == uTubes[i + 1].z) {
        vec2 near = getNearest(p, uTubes[i].xy, uTubes[i + 1].xy);
        float d = distance(p, near);
        int group = int(uTubes[i].w + 0.5);
        if (d < far[group]) {
          far[group] = d;
          at[group] = near;
        }
      }
    }
    for (int group = 0; group < 4; group += 1) {
      float power = getTubePower(group, at[group], level, uDrive.x, uTime) * (1.0 + 0.5 * uDrive.y);
      glow += getTubeLight(group, far[group], power);
      wash += power / (1.0 + far[group] * far[group] / 260.0);
    }
    glow.y += getStrike(0, level, uTime) * getTongues(p, far[0], 1.0, uTime);
    for (int i = 0; i < LEAPS; i += 1) {
      vec2 seed;
      float leap = getLeap(i, level, uTime, seed);
      int from = int(tubeHash(seed) * float(TUBE_COUNT - 1));
      if (leap > 0.0 && uTubes[from].z == uTubes[from + 1].z) {
        vec2 root = mix(uTubes[from].xy, uTubes[from + 1].xy, tubeHash(seed + 1.0));
        glow.x += leap * getBolt(p - root, seed, uTime);
      }
    }
  }

  vec3 light = burnOut(glow);
  vec3 steel = photo.rgb * (1.0 - exp(-wash * vec3(0.24, 0.5, 0.92)));
  light += steel * (1.0 - light);
  float spill = (1.0 - photo.a) * wash * 0.09;
  light += vec3(0.24, 0.46, 1.0) * spill * (1.0 - light);

  for (int side = 0; side < 2; side += 1) {
    float row = side == 0 ? 0.27 : 0.76;
    vec2 beam = vec2(5.0 - p.x, p.y - row * uSize.y);
    float open = 5.0 + max(beam.x, 0.0) * 0.34;
    float cone = smoothstep(-2.0, 10.0, beam.x) * exp(-beam.y * beam.y / (open * open)) / (1.0 + beam.x * beam.x / 2600.0);
    light += vec3(1.0, 0.95, 0.84) * cone * uCharge.z * 0.26 * (1.0 - light);
    vec2 lamp = p - vec2(0.957, side == 0 ? 0.2 : 0.78) * uSize;
    float red = 0.5 / (1.0 + dot(lamp, lamp) / 5.0) + 0.22 / (1.0 + dot(lamp, lamp) / 160.0);
    light += vec3(1.0, 0.09, 0.05) * red * uCharge.w * (1.0 - light);
  }

  // Nothing may show where the canvas ends.
  vec2 rim = min(p + uMargin, uSize + uMargin - p);
  light *= smoothstep(0.0, 45.0, min(rim.x, rim.y));
  float glare = max(light.r, max(light.g, light.b));
  // Light with no alpha at all is lost on its way to a wide-gamut screen, and
  // left the haze with an edge where its alpha rounded down to nothing.
  float solid = max(glare * glare, step(0.5 / 255.0, glare) / 255.0);
  float shade = photo.a * getRoomDark(p - uSize * 0.5, uRoom) * (1.0 - solid);
  vec3 color = light + vec3(0.022, 0.03, 0.06) * shade;
  vec2 grain = gl_FragCoord.xy + fract(uTime) * 61.0;
  float grit = (tubeHash(grain * 0.731) + tubeHash(grain.yx * 0.517) - 1.0) / 255.0;
  outColor = clamp(vec4(color + grit * step(0.002, glare + shade), solid + shade), 0.0, 1.0);
}
