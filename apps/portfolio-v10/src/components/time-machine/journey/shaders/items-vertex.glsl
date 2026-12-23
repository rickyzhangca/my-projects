// The desk's items: their outlines on the flat desk, pulled up to height.
layout(location = 0) in vec4 aCorner;
layout(location = 1) in vec4 aSide;
layout(location = 2) in vec3 aStock;

// Where the road's zero lies on the desk.
uniform vec4 uDesk;
// x: how much of their height they stand at; y: how lit the desk is.
uniform vec2 uItems;

out vec3 vPoint;
out vec3 vStock;
out vec3 vNormal;
// x: along the side, px; y: up it, 0 to 1; z: what it is made of.
out vec3 vSide;

void main() {
  vPoint = vec3(uDesk.x - aCorner.x, aCorner.y - uDesk.y, aCorner.z * uItems.x);
  vNormal = vec3(-aSide.x, aSide.y, 0.0);
  vStock = aStock;
  vSide = vec3(dot(aCorner.xy, vec2(-aSide.y, aSide.x)), aCorner.w, aSide.z);
  gl_Position = project(vPoint);
}
