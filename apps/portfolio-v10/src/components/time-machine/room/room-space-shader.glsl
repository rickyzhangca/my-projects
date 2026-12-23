// The room, drawn behind the windows' elements through the same camera
// (time-machine-projection.ts). Everything but the windows' sides is light
// over the room's own vignette behind the canvas.
uniform vec2 uViewport;
uniform float uDensity;
uniform vec3 uEye;
// The directions of the picture's right, down and depth.
uniform mat3 uAxes;
// The bare desk, and whether that is what the camera is over.
uniform vec4 uBare;

out vec4 outColor;

void main() {
  vec2 screen = vec2(gl_FragCoord.x, 0.0) / uDensity;
  screen.y = uViewport.y - gl_FragCoord.y / uDensity;
  vec3 ray = normalize(uAxes * vec3((screen - uViewport * 0.5) / uFocal, 1.0));

  if (uBare.a > 0.5) {
    // It goes on under the page and past it, into the dark.
    float reach = uEye.z / max(-ray.z, 1e-4);
    float seen = ray.z < 0.0 ? exp(-max(reach - 4000.0, 0.0) / 5000.0) : 0.0;
    outColor = vec4(uBare.rgb, 1.0) * seen;
    return;
  }

  vec3 light = vec3(0.0);
  if (ray.y > 1e-4) {
    light = getFloor(uEye, ray, getFloorY());
  }
  float side = 0.0;
  float index = 0.0;
  if (ray.z < 0.0) {
    side = getSide(uEye, ray, index);
  }
  vec3 color = mix(light, getSideColor(uEye, index), side);
  // Breaks up 8-bit bands in the long, dark falloffs.
  color += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  color = max(color, 0.0);
  // Premultiplied: Safari drops light brighter than its own alpha. Over a room
  // this dark, covering it by as much as is added looks the same as adding.
  outColor = vec4(color, max(side, max(color.r, max(color.g, color.b))));
}
