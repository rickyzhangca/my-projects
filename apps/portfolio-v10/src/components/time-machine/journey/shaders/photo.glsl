// The camera that took the car's photo: parallel, tilted towards the
// screen's bottom. x: cos and y: sin of its tilt, z: how far the photo's
// middle is from the line the car stands on, metres; w: -1 for the car's
// reflection in the floor.
uniform vec4 uPose;
// The photo's box, metres across and high; and the room round it.
uniform vec4 uBox;

// Where a point of the car is in the photo's box, -1 to 1 (y down), and how
// near it is to that camera, metres.
vec3 toPhoto(vec3 metres) {
  return vec3(
    -metres.x * 2.0 / uBox.x,
    (metres.y * uPose.x - metres.z * uPose.y - uPose.z) * 2.0 / uBox.y,
    metres.y * uPose.y + metres.z * uPose.x
  );
}
