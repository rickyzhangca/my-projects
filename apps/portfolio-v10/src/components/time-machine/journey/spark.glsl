out vec4 outColor;

// A wisp off ground that has burned out, drawn up and torn by the air.
vec4 getSmoke(vec2 card, float thick, float seed) {
  float up = card.y;
  vec2 p = vec2(card.x - 0.5, up);
  p.x += (noise2(vec2(up * 2.6 - uTime * 0.8, seed * 31.0)) - 0.5) * 0.5 * up;
  float body = exp(-pow(abs(p.x) / (0.05 + 0.24 * up), 2.0));
  float torn = noise2(vec2(p.x * 9.0 + seed * 17.0, up * 5.0 - uTime * 1.5));
  torn = torn * 0.65 + 0.35 * noise2(vec2(p.x * 21.0, up * 13.0 - uTime * 2.6 + seed * 9.0));
  float cover = body * smoothstep(0.2, 0.75, torn) * smoothstep(0.0, 0.12, up) * smoothstep(1.0, 0.35, up);
  cover *= thick * 0.3 * smoothstep(0.0, 0.14, card.x) * smoothstep(1.0, 0.86, card.x);
  vec3 lamp = vec3(0.2, 0.22, 0.26) + vec3(0.5, 0.2, 0.05) * exp(-up * 5.0);
  return vec4(lamp * cover, cover);
}

// The light ahead of the car: a boiling white heart, and lightning that
// strikes out of it on a new path every few frames.
vec3 getPlasma(vec2 p, float grown) {
  float d = length(p);
  vec2 way = p / max(d, 1e-3);
  float boil = noise2(way * 2.4 + uTime * 8.0) + 0.6 * noise2(way * 6.0 - uTime * 13.0);
  float r = d * (0.8 + 0.34 * boil);
  float body = mix(0.02, 0.13, grown);
  // At first only a brighter patch of what boils off the nose.
  float heart = smoothstep(body, body * 0.55, r) * smoothstep(0.12, 0.5, grown);
  float corona = exp(-max(r - body, 0.0) * 17.0);
  float far = 0.022 / (d * d + 0.03);
  float bolts = 0.0;
  for (int i = 0; i < 5; i += 1) {
    float beat = uTime * 13.0 + float(i) * 0.37;
    float seed = floor(beat) * 7.3 + float(i) * 31.7;
    float angle = hash2(vec2(seed, 1.7)) * 6.2832;
    vec2 to = vec2(cos(angle), sin(angle));
    float along = dot(p, to);
    float across = dot(p, vec2(-to.y, to.x));
    across += (noise2(vec2(along * 11.0, seed)) - 0.5) * 0.42 * along;
    float reach = 0.35 + 0.5 * hash2(vec2(seed, 5.1));
    bolts += exp(-abs(across) * 95.0) * smoothstep(reach, 0.08, along) * step(0.0, along) * (1.0 - fract(beat));
  }
  bolts *= smoothstep(0.15, 0.6, grown);
  return vec3(1.0) * (heart + bolts * 0.8) + ELECTRIC * (corona * 1.3 + far * 0.75 + bolts * 0.7);
}

void main() {
  float fade = exp(-max(length(uEye - vPoint) - 1700.0, 0.0) / 2200.0);
  if (vLook.x > 6.5) {
    outColor = getJet(vCard, (vLook.x - 7.0) / 0.9, fract(dot(vLook.yzw, vec3(0.013, 0.031, 0.047)))) * fade;
    return;
  }
  if (vLook.x > 5.5) {
    outColor = getSmoke(vCard, vLook.y, vLook.z) * fade;
    return;
  }
  if (vLook.x > 4.5) {
    // A drop of water, or ice, in the light of it.
    float d = length(vCard * 2.0 - 1.0);
    vec3 color = mix(ELECTRIC, vec3(1.0), 0.6) * (exp(-d * d * 14.0) + 0.2 * exp(-d * 4.0)) * smoothstep(1.0, 0.7, d);
    outColor = vec4(color, max(color.r, color.b)) * smoothstep(0.0, 0.5, vLook.y) * (0.35 + 0.65 * uBurst);
    return;
  }
  if (vLook.x > 3.5) {
    outColor = getBurst(vec2(vCard.x, 1.0 - vCard.y), vLook.y, vLook.z, vLook.w);
    return;
  }
  bool isPlasma = vLook.x < 1.5;
  // The light ahead is whole until the slice opens round it.
  float shown = isSeen(vPoint) ? 1.0 : 0.0;
  shown = isPlasma ? mix(1.0, shown, smoothstep(0.0, 0.45, uSlice.z)) : shown;
  if (shown <= 0.0) {
    discard;
  }
  if (isPlasma) {
    vec2 p = vCard * 2.0 - 1.0;
    vec3 color = getPlasma(p, vLook.y) * smoothstep(1.0, 0.45, length(p)) * smoothstep(0.0, 0.2, vLook.y) * fade * shown;
    outColor = vec4(min(color, 1.0), min(max(color.r, color.b), 1.0));
    return;
  }
  // A lamp's glare: a hot heart, a wide soft skirt and a faint streak.
  vec2 p = vCard * 2.0 - 1.0;
  float d = length(p);
  float glare = exp(-d * 13.0) * 1.3 + exp(-d * 4.2) * 0.34;
  glare += exp(-abs(p.y) * 46.0) * exp(-abs(p.x) * 3.4) * 0.3;
  glare *= smoothstep(1.0, 0.6, d) * vLook.y * fade;
  vec3 tint = vLook.x > 2.5 ? vec3(1.0, 0.07, 0.03) : vec3(1.0, 0.93, 0.8);
  vec3 color = mix(tint, vec3(1.0), clamp(glare - 0.75, 0.0, 1.0)) * glare;
  outColor = vec4(min(color, 1.0), min(max(color.r, color.b), 1.0));
}
