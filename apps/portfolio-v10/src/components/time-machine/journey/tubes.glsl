// The car's glowing bands in space (tube-light.glsl): each is lit in the
// px of the photo at its own distance, so that seen from the desk it is the
// desk's own picture of it, and lies as deep as the steel it runs along.
uniform vec4 uTubePhoto[TUBE_COUNT];
uniform vec4 uTubeScreen[TUBE_COUNT];
uniform vec3 uTubePoint[TUBE_COUNT];
// Which way the car's front and its left are on screen.
uniform vec4 uTubeWays;
// x: how much of them shows, y: the time the desk's own light goes by.
uniform vec2 uTubeShare;
uniform vec2 uFire;

flat in int vTube;
in vec2 vAt;
out vec4 outColor;

void main() {
  float drive = uFire.y;
  float level = uCharge.x;
  float far = 1e6;
  int from = 0;
  float along = 0.0;
  for (int i = 0; i < TUBE_COUNT - 1; i += 1) {
    if (int(uTubePhoto[i].z + 0.5) != vTube || uTubePhoto[i + 1].z != uTubePhoto[i].z) {
      continue;
    }
    vec2 way = uTubeScreen[i + 1].xy - uTubeScreen[i].xy;
    float at = clamp(dot(vAt - uTubeScreen[i].xy, way) / max(dot(way, way), 1e-4), 0.0, 1.0);
    float d = distance(vAt, uTubeScreen[i].xy + way * at);
    if (d < far) {
      far = d;
      from = i;
      along = at;
    }
  }
  vec4 near = mix(uTubeScreen[from], uTubeScreen[from + 1], along);
  vec3 point = mix(uTubePoint[from], uTubePoint[from + 1], along);
  vec2 photo = mix(uTubePhoto[from].xy, uTubePhoto[from + 1].xy, along);
  int group = int(uTubePhoto[from].w + 0.5);
  gl_FragDepth = near.w;
  if (!isSeen(point) || (uRoad.x > 0.0 && point.x > 0.0)) {
    discard;
  }
  vec2 off = (vAt - near.xy) / near.z;
  vec2 across = vec2(-dot(off, uTubeWays.xy), dot(off, uTubeWays.zw));
  float d = far / near.z;
  vec2 glow = getTubeLight(group, d, getTubePower(group, photo, level, drive, uTubeShare.y));
  float reach = 70.0;
  if (group == 0) {
    // Driving, it reaches out for the light ahead.
    glow.y += getStrike(0, level, uTubeShare.y) * getTongues(photo + across, d, 1.0 + drive, uTubeShare.y);
    reach = 130.0;
  }
  glow *= smoothstep(reach, reach * 0.6, d);
  for (int i = 0; i < LEAPS; i += 1) {
    vec2 seed;
    float leap = getLeap(i, level, uTubeShare.y, seed);
    int root = int(tubeHash(seed) * float(TUBE_COUNT - 1));
    if (leap > 0.0 && int(uTubePhoto[root].z + 0.5) == vTube && uTubePhoto[root].z == uTubePhoto[root + 1].z) {
      vec4 at = mix(uTubeScreen[root], uTubeScreen[root + 1], tubeHash(seed + 1.0));
      vec2 v = (vAt - at.xy) / at.z;
      glow.x += leap * getBolt(vec2(-dot(v, uTubeWays.xy), dot(v, uTubeWays.zw)), seed, uTubeShare.y);
    }
  }
  float distance_ = length(uEye - point);
  float fade = exp(-max(distance_ - 1500.0, 0.0) / 1500.0);
  vec3 light = burnOut(glow) * uTubeShare.x * mix(1.0, fade, isInRoom(point.x) ? 1.0 : uRoad.w);
  float glare = max(light.r, max(light.g, light.b));
  // Never quite without alpha, or a wide-gamut screen loses it (charge-glow).
  outColor = vec4(light, max(glare * glare, step(0.5 / 255.0, glare) / 255.0));
}
