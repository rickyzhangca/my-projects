// Where the car is, ahead of its look: the steel under other steel is then
// never lit. Cut as car.glsl is.
in vec3 vPoint;

void main() {
  if (!isSeen(vPoint) || (uRoad.x > 0.0 && vPoint.x > -5.0)) {
    discard;
  }
}
