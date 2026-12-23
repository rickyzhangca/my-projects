// The ground round each of the desk's items that its shadow can reach.
// Its middle and half its size on the flat desk.
layout(location = 0) in vec4 aBox;
// The cosine and sine it is turned by, its corners' radius, how thick it is.
layout(location = 1) in vec4 aTurn;
// How high what it lies on is: its shadow falls on that.
layout(location = 2) in float aBase;

// Where the road's zero lies on the desk.
uniform vec4 uDesk;
// x: how much of their height the items stand at.
uniform vec2 uItems;

out vec3 vPoint;
// On the item's own axes, from its middle.
out vec2 vOwn;
flat out vec4 vBox;
flat out vec4 vTurn;

// Past this the lights are too weak to throw one, metres.
const float REACH = 1.7;

void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  vOwn = corner * (aBox.zw + REACH * uRoad.z);
  vec2 desk = aBox.xy + vec2(vOwn.x * aTurn.x - vOwn.y * aTurn.y, vOwn.x * aTurn.y + vOwn.y * aTurn.x);
  vPoint = vec3(uDesk.x - desk.x, desk.y - uDesk.y, aBase * uItems.x);
  vBox = aBox;
  vTurn = vec4(aTurn.xyz, aTurn.w * uItems.x);
  // Clear of the sheet it falls on.
  gl_Position = project(vPoint + vec3(0.0, 0.0, 0.25));
}
