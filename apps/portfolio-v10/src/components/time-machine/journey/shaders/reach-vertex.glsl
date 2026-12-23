layout(location = 0) in vec3 aPosition;

// The car as its photo's camera sees it, for its depth alone.
void main() {
  vec3 at = toPhoto(aPosition);
  gl_Position = vec4(at.x, at.y, -at.z / 3.0, 1.0);
}
