// The wheels' faces, baked from the model's own with every fin
// (tools/bake-timecar-wheel.py), turned as far as the car has rolled.
// Its colour, and how far it faces ahead and up, 0.5 being not at all.
uniform sampler2D uWheel;
// x: how far it has rolled from its spot on the desk, y: how far it rolls
// while a frame is taken. Metres.
uniform vec2 uRolled;

// Each axle's place along the car and its height, and its tyres' radius.
const vec3 FRONT_AXLE = vec3(1.2164, 0.2825, 0.2817);
const vec3 REAR_AXLE = vec3(-1.1069, 0.3168, 0.3168);
// Where the rim ends and the tyre starts, over the tyre's radius.
const float RIM = 0.66;
const int BLURS = 10;

struct Wheel {
  vec3 normal;
  float color;
  // How much of a point is the wheel's face and not its tread, 0 to 1.
  float share;
  float rubber;
};

Wheel getWheel(vec3 body) {
  vec3 axle = body.x > 0.0 ? FRONT_AXLE : REAR_AXLE;
  vec2 at = (body.xz - axle.xy) / axle.z;
  float side = body.y > 0.0 ? 1.0 : -1.0;
  vec3 sum = vec3(0.0);
  for (int i = 0; i < BLURS; i += 1) {
    float angle = (uRolled.x + uRolled.y * (float(i) / float(BLURS - 1) - 0.5)) / axle.z;
    float c = cos(angle);
    float s = sin(angle);
    vec2 on = vec2(c * at.x - s * at.y, s * at.x + c * at.y) * vec2(side, 1.0);
    vec3 texel = texture(uWheel, vec2(0.5 + 0.5 * on.x, 0.5 - 0.5 * on.y)).rgb;
    vec2 facing = (texel.gb * 2.0 - 1.0) * vec2(side, 1.0);
    sum += vec3(texel.r, c * facing.x + s * facing.y, c * facing.y - s * facing.x);
  }
  sum /= float(BLURS);
  float away = length(at);
  float out_ = sqrt(max(1.0 - dot(sum.yz, sum.yz), 0.02));
  return Wheel(
    normalize(vec3(sum.y, side * out_, sum.z)),
    sum.x,
    smoothstep(1.0, 0.94, away),
    smoothstep(RIM - 0.01, RIM + 0.01, away)
  );
}
