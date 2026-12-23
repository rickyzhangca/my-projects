layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec4 aNormal;
// Its metalness, its roughness and what it is (tools/bake-timecar-mesh.py).
layout(location = 2) in vec4 aSurface;
layout(location = 3) in vec2 aAtlas;

out vec3 vPoint;
out vec3 vNormal;
out float vOpen;
out vec2 vAtlas;
flat out vec3 vTone;
out vec3 vSurface;
out vec3 vBody;
out vec3 vPhoto;

uniform sampler2D uPicture;

const float ATLAS_STEPS = 8191.0;

// The bonnet's and the roof's light in the desk's picture of the car, over
// what the studio gives them.
vec3 getTone() {
  vec4 lit = textureLod(uPicture, vec2(0.25, 0.42), 5.0) + textureLod(uPicture, vec2(0.25, 0.62), 5.0) + textureLod(uPicture, vec2(0.58, 0.45), 5.0);
  vec3 steel = pow(lit.rgb / max(lit.a, 0.01), vec3(2.2));
  return lit.a > 0.5 ? clamp(steel / 0.68, 0.25, 1.4) : vec3(1.0);
}

void main() {
  vPoint = toRoad(aPosition);
  vNormal = aNormal.xyz * vec3(1.0, 1.0, uPose.w);
  vBody = aPosition;
  vTone = getTone();
  vPhoto = toPhoto(aPosition);
  vOpen = aNormal.w * 0.5 + 0.5;
  // Its rows run down, the bake's up.
  vAtlas = vec2(aAtlas.x, ATLAS_STEPS - aAtlas.y) / ATLAS_STEPS;
  vSurface = vec3(aSurface.xy, aSurface.z * 255.0);
  gl_Position = project(vPoint);
}
