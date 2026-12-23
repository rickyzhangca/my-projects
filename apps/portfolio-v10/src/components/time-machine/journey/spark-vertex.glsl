// Upright cards that turn to the camera: the smoke of the fire, the burst the car is gone in, and the glare of lamps and charge.
// A lamp is where it is on the car, metres.
layout(location = 0) in vec4 aPlace;
// x: what it is (sparks.ts); the rest is its own.
layout(location = 1) in vec4 aLook;

out vec2 vCard;
flat out vec4 vLook;
flat out vec3 vFrom;
out vec3 vPoint;

void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vCard = corner;
  vLook = aLook;
  vFrom = aPlace.xyz;
  bool isLamp = aLook.x > 1.5 && aLook.x < 3.5;
  vec3 at = isLamp ? toRoad(aPlace.xyz) : aPlace.xyz;
  if (aLook.x > 6.5) {
    // A jet is drawn along itself, its flat side to the camera.
    vec3 side = normalize(cross(aLook.yzw, uEye - aPlace.xyz) + vec3(1e-4, 0.0, 0.0));
    vPoint = aPlace.xyz + aLook.yzw * corner.y + side * (corner.x - 0.5) * aPlace.w;
    gl_Position = project(vPoint);
    return;
  }
  bool isBurst = aLook.x > 3.5 && aLook.x < 4.5;
  bool isSmoke = aLook.x > 5.5;
  vec3 right = isSmoke ? normalize(vec3(uAxes[0].xy, 0.0) + vec3(1e-4, 0.0, 0.0)) : uAxes[0];
  vec3 up = isSmoke ? vec3(0.0, 0.0, 1.0) : -uAxes[1];
  float size = abs(aPlace.w);
  vec2 sides = vec2(size * 2.0);
  float foot = 0.5;
  if (isBurst) {
    sides = vec2(aPlace.w, size);
    // The ground in tools/render-burst.py.
    foot = 0.143;
  } else if (isSmoke) {
    sides = vec2(size, size * 1.7);
    foot = 0.0;
  }
  vPoint = at + right * (corner.x - 0.5) * sides.x + up * (corner.y - foot) * sides.y;
  gl_Position = project(vPoint);
  if (aLook.x > 0.5 && aLook.x < 1.5 || isBurst) {
    // Its card dips into what lies under it, but light has no such edge.
    vec4 near = project(aPlace.xyz + normalize(uEye - aPlace.xyz) * 1.2 * uRoad.z);
    gl_Position.z = near.z / max(near.w, 1.0) * gl_Position.w;
  }
  if (isLamp) {
    // A lens throws its light the way it faces, and stands out of its housing.
    vec3 way = normalize(uEye - at);
    vLook.y *= smoothstep(-0.35, 0.5, way.x * aLook.z);
    vec4 near = project(at + way * 0.25 * uRoad.z);
    gl_Position.z = near.z / max(near.w, 1.0) * gl_Position.w;
  }
}
