// The light of the charge, as the film's camera has it: tubes that burn out
// to white, a blue haze round them, plasma boiling off the nose and short
// bolts that leap from tube to steel. Distances are px of the car's photo.
// Shared by the car on the desk and its 3D self, so that one can take over
// from the other in mid flicker.
float tubeHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float tubeNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(tubeHash(i), tubeHash(i + vec2(1.0, 0.0)), f.x),
    mix(tubeHash(i + vec2(0.0, 1.0)), tubeHash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

// By group: the charge it strikes at, how hot it burns and how wide it is.
const float TUBE_FROM[4] = float[4](0.04, 0.22, 0.36, 0.5);
const float TUBE_HEAT[4] = float[4](1.5, 0.42, 0.95, 0.6);
const float TUBE_WIDTH[4] = float[4](1.5, 0.75, 1.0, 0.8);

// A tube strikes like a fluorescent one: a stutter, then it holds.
float getStrike(int group, float level, float time) {
  float from = TUBE_FROM[group];
  float stutter = step(0.45, tubeHash(vec2(floor(time * 24.0), from * 91.0)));
  float steady = smoothstep(from + 0.12, from + 0.26, level);
  return smoothstep(from, from + 0.3, level) * mix(0.25 + 0.75 * stutter, 1.0, steady);
}

// What a tube gives off at `at`: an unsteady current, with surges running
// forward along the car to the nose, the faster the harder it drives.
float getTubePower(int group, vec2 at, float level, float drive, float time) {
  float strike = getStrike(group, level, time);
  float hum = 0.82 + 0.3 * tubeNoise(vec2(time * 8.0, float(group) * 17.0));
  float grain = 0.8 + 0.4 * tubeNoise(vec2(at.x * 0.11 + time * 5.0, at.y * 0.11 + float(group) * 5.0));
  float run = fract((at.x + time * mix(170.0, 420.0, drive)) / 150.0) - 0.5;
  return strike * TUBE_HEAT[group] * hum * grain * (1.0 + 1.1 * exp(-run * run * 90.0));
}

// x: what burns white `d` away from it, y: the haze round that.
vec2 getTubeLight(int group, float d, float power) {
  float r = d / TUBE_WIDTH[group];
  return power * vec2(5.0 * exp(-r * r), 0.95 / (1.0 + r * r * 0.3) + 0.16 * exp(-d / 17.0));
}

// The nose throws tongues of it ahead, boiling, never a clean ball. `p` in
// the photo, `d` from the nose's tube.
float getTongues(vec2 p, float d, float reach, float time) {
  float boil = tubeNoise(p * 0.085 + vec2(time * 3.4, 0.0)) * 0.65;
  boil += tubeNoise(p * 0.21 + vec2(time * 6.0, time * 1.3)) * 0.35;
  float far = 5.0 + 24.0 * reach * boil * boil;
  return smoothstep(9.0, -4.0, p.x) * exp(-d / far) * smoothstep(0.25, 0.7, boil) * (0.3 + 1.1 * exp(-d / 16.0));
}

const int LEAPS = 6;

// Where the `i`th bolt is in its short life, 1 to 0, and what makes it that
// one and no other.
float getLeap(int i, float level, float time, out vec2 seed) {
  float beat = time * (7.0 + float(i) * 1.7) + float(i) * 0.37;
  seed = vec2(floor(beat) * 0.713 + float(i) * 7.31, float(i) * 3.17);
  float fade = 1.0 - fract(beat);
  return tubeHash(seed + 9.0) > 0.2 + 0.55 * level * level ? 0.0 : fade * fade * smoothstep(0.2, 0.6, level);
}

// That bolt's light at `v` from where it leaves the tube.
float getBolt(vec2 v, vec2 seed, float time) {
  float angle = tubeHash(seed + 2.0) * 6.2832;
  vec2 way = vec2(cos(angle), sin(angle));
  float along = dot(v, way) / (9.0 + 17.0 * tubeHash(seed + 3.0));
  if (along < -0.1 || along > 1.1) {
    return 0.0;
  }
  float jag = floor(time * 30.0);
  float bend = (tubeNoise(vec2(along * 5.0, seed.x * 9.0 + jag)) - 0.5) * 9.0;
  bend += (tubeNoise(vec2(along * 15.0, seed.y * 5.0 + jag)) - 0.5) * 3.0;
  float across = dot(v, vec2(-way.y, way.x)) - bend * smoothstep(0.0, 0.25, along);
  float body = smoothstep(-0.05, 0.05, along) * smoothstep(1.0, 0.35, along);
  return body * (exp(-across * across * 3.2) * 4.0 + 0.5 / (1.0 + across * across * 0.5));
}

// Film: every colour burns out in turn, blue first, to white.
vec3 burnOut(vec2 light) {
  return 1.0 - exp(-(light.x * vec3(0.75, 1.0, 1.3) + light.y * vec3(0.2, 0.5, 1.15)));
}
