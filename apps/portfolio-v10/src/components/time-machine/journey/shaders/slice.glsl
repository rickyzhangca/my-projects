// The time slice, and the other world through it: the dark room as the car
// leaves (room-scene.glsl), the lit desk as it comes home.
uniform vec3 uRoomOrigin;
// The road's axes in the room.
uniform mat3 uRoomAxes;
uniform vec3 uDeskColor;

out vec4 outColor;

// The room's vignette, as time-machine-room.tsx has it behind the row.
vec3 getAir() {
  vec2 at = gl_FragCoord.xy / uDensity / uViewport;
  float out_ = length((at - vec2(0.5, 0.65)) / vec2(1.2, 0.9)) / 0.7;
  return mix(vec3(34.0, 37.0, 46.0), vec3(13.0, 15.0, 19.0), min(out_, 1.0)) / 255.0;
}

vec3 getRoom(vec3 eye, vec3 ray) {
  vec3 color = getAir();
  float travel = uReach;
  if (ray.y > 1e-4) {
    color += getFloor(eye, ray, getFloorY());
  }
  if (ray.z < 0.0) {
    float index;
    float side = getSide(eye, ray, index);
    color = mix(color, getSideColor(eye, index), side);
    float reach = -eye.z / ray.z;
    vec2 hit = (eye + ray * reach).xy;
    float at = floor((hit.x - uRow.x) / uLayout.x + 1.0);
    if (at >= 0.0 && at < uLayout.y) {
      vec4 rect = getRect(at);
      float pixel = reach / uFocal;
      float face = smoothstep(pixel, -pixel, sdRect(hit, rect, at < 0.5 ? uLayout.w : uLayout.z));
      vec2 uv = (hit - rect.xy) / rect.zw;
      vec3 page = texture(uPages, vec3(uv, at)).rgb;
      // As the page itself is veiled (time-machine-frame-windows.ts).
      vec3 middle = vec3(rect.xy + rect.zw * 0.5, 0.0);
      float depth = dot(middle - eye, uRoomAxes * uAxes[2]) / uReach;
      page *= at < 0.5 ? uPresentLight : exp(-1.15 * max(depth - 1.0, 0.0));
      color = mix(color, page * 0.95, face);
    }
  }
  return color;
}

// As dark as ground.glsl has it when the camera comes onto it.
vec3 getDesk(vec3 eye, vec3 ray) {
  vec3 haze = vec3(0.024, 0.031, 0.06);
  if (ray.z >= 0.0) {
    return haze;
  }
  float reach = -eye.z / ray.z;
  float fog = 1.0 - exp(-max(reach - 700.0, 0.0) / 1500.0);
  vec2 p = (eye + ray * reach).xy;
  vec3 car = p.x > 0.0 ? getCarLight(p, getUnder(p)) : vec3(0.0);
  return mix(uDeskColor * 0.1 + haze * 0.9, haze, fog) + car * exp(-max(reach - 900.0, 0.0) / 2400.0);
}

void main() {
  outColor = vec4(0.0);
  vec3 ray = getRay(gl_FragCoord.xy);
  float reach = -uEye.x / ray.x;
  if (uSlice.z <= 0.0 || reach <= 0.0) {
    return;
  }
  vec3 hit = uEye + ray * reach;
  float tear = getTear(hit.yz);
  float pixel = reach / uLens;
  // It stands on the ground: under that there is no more of it to see.
  float above = smoothstep(-pixel, pixel, hit.z);
  float inside = uRoad.y > 0.5 ? 0.0 : smoothstep(-pixel, pixel, tear * max(uSlice.x, 1.0));
  // Light first: a hole a few px wide would be a black speck.
  inside *= smoothstep(0.03, 0.2, uSlice.z) * above;
  float width = min(uSlice.x, 900.0);
  float off = abs(tear) * width;
  vec3 color = vec3(0.0);
  if (inside > 0.0) {
    // Space gives round the tear: the other world is drawn out along its
    // edge, as through the rim of a lens.
    float bend = exp(-off / (0.16 * width)) * uSlice.w;
    vec2 out_ = normalize(getTearPlace(hit.yz) + 1e-4);
    vec3 way = normalize(ray - vec3(0.0, out_ * bend * 0.55));
    color = uRoad.x > 0.0
      ? getRoom(uRoomOrigin + uRoomAxes * uEye, uRoomAxes * way)
      : getDesk(uEye, way);
    color *= 1.0 - 0.45 * bend;
    // The charge shimmers over the gap, thinner towards its middle.
    float grain = 0.22 * uRoad.z;
    float veil = noise2(hit.yz / grain + vec2(uTime * 3.0, -uTime * 5.0));
    // Right before the lens its grain would be blots: there it is even.
    float shimmer = mix(veil * veil, 0.3, smoothstep(20.0, 55.0, grain / pixel));
    color += ELECTRIC * bend * (0.1 + 0.32 * shimmer) * smoothstep(0.3, 2.5, reach / uRoad.z);
  }
  float halo = tear < 0.0 ? exp(-off / 60.0) * 0.3 : exp(-off / 34.0) * 0.24;
  // Where the edge meets the ground the charge runs off into it.
  float foot = exp(-max(hit.z, 0.0) / (0.14 * uRoad.z));
  vec3 glow = getRim(off, 3.2 + 5.0 * foot) * (1.0 + 0.7 * foot) + ELECTRIC * halo;
  glow *= uSlice.w * above;
  color = color * inside + glow;
  outColor = vec4(min(color, 1.0), max(inside, min(max(glow.r, glow.b), 1.0)));
}
