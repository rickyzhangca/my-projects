// What the desk shows of the car, worn by the car itself: every point the
// photo's camera saw has its own pixel of it. What that camera could not
// see is the car's own steel, which takes over all round as the view turns.
in vec3 vPhoto;
// The picture (premultiplied), and how near its camera each pixel is.
uniform sampler2D uPicture;
uniform sampler2D uWitness;
// x: how much of the picture it wears, y: how much of the desk's own car
// still lies under it.
uniform vec2 uWorn;

vec4 getPicture() {
  vec2 at = vPhoto.xy * 0.5 * uBox.xy / uBox.zw + 0.5;
  return textureLod(uPicture, at, 0.0);
}

// How well the photo's camera saw this point: not past what stood before
// it, and hardly along a surface.
float getWitness(vec3 normal) {
  vec2 at = vPhoto.xy * 0.5 + 0.5;
  vec2 texel = 1.0 / vec2(textureSize(uWitness, 0));
  float seen = 0.0;
  for (int i = 0; i < 4; i += 1) {
    vec2 off = (vec2(i & 1, i >> 1) - 0.5) * 1.5 * texel;
    float reach = (0.5 - texture(uWitness, at + off).r) * 6.0;
    seen += smoothstep(0.07, 0.03, reach - vPhoto.z) * 0.25;
  }
  return seen * smoothstep(0.08, 0.35, dot(normal, vec3(0.0, uPose.y, uPose.x)));
}
