// The fire along the tyres' tracks: sheets of it standing on each, as long as
// the road, one behind the other. A card for every flame showed as cards.
#define SHEETS 3

// -1 draws the fire's reflection in the floor instead.
uniform float uMirror;
uniform float uBurnLength;

// Along the road and up from it, metres.
out vec2 vAt;
// x: the track, -1 or 1; y: which of its sheets, from 0.
flat out vec2 vSheet;
out vec3 vPoint;

// As high as tools/render-flames.py has it, metres.
const float HIGH = 1.0;

void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  // Furthest first: the camera is on the car's left.
  // The floor blurs what it shows: one sheet a track is enough for that.
  int sheets = uMirror < 0.0 ? 1 : SHEETS;
  int sheet = uMirror < 0.0 ? 1 : gl_InstanceID % SHEETS;
  float side = gl_InstanceID < sheets ? -1.0 : 1.0;
  vSheet = vec2(side, float(sheet));
  float metre = uRoad.z;
  vAt = vec2(corner.x * uBurnLength / metre, corner.y * HIGH);
  float across = side * 0.76 + (float(sheet) - 1.0) * 0.075;
  vPoint = vec3(vAt.x, across, vAt.y * uMirror) * metre;
  gl_Position = project(vPoint);
}
