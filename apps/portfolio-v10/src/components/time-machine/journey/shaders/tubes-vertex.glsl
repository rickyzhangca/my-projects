// One card per tube, round all its light can reach on screen (car-tubes.ts).
uniform vec4 uTubeBox[TUBES];

flat out int vTube;
out vec2 vAt;

void main() {
  vec4 box = uTubeBox[gl_InstanceID];
  vAt = mix(box.xy, box.zw, vec2(gl_VertexID & 1, gl_VertexID >> 1));
  vTube = gl_InstanceID;
  gl_Position = vec4(vAt.x / uViewport.x * 2.0 - 1.0, 1.0 - vAt.y / uViewport.y * 2.0, 0.0, 1.0);
}
