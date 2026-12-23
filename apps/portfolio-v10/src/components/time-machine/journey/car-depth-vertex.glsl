layout(location = 0) in vec3 aPosition;

out vec3 vPoint;

void main() {
  vPoint = toRoad(aPosition);
  gl_Position = project(vPoint);
}
