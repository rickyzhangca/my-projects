// Where a point of the car is on the road: the mesh, its lamps' glare and
// whatever else sits on it all go by this, so they cannot come apart.
// How high its front and rear tyres stand on what lies on the desk, px.
uniform vec2 uRide;
// The engine shaking it, px.
uniform vec3 uShake;

vec3 toRoad(vec3 metres) {
  // Seen by its photo the car lies sheared flat on the desk: the same picture
  // as an angled, parallel one, but standing there for the camera to go round.
  vec3 flat_ = vec3(metres.x, metres.y * uPose.x - metres.z * uPose.y, metres.z * 0.03);
  vec3 body = mix(flat_, metres, uCar.z);
  float along = clamp((metres.x + 1.107) / 2.323, -0.5, 1.5);
  body.z += mix(uRide.y, uRide.x, along) * uCar.z / uRoad.z;
  body.z *= uPose.w;
  return body * uRoad.z + vec3(uCar.x, 0.0, 0.0) + uShake * vec3(1.0, 1.0, uPose.w);
}
