/** GLSL for the swag bag (see swag-bag-shader.ts). What shows under the parted film and inside the slit. */
export const BAG_LAYERS = /* glsl */ `vec3 underFilm(vec2 p, vec2 filmP, float film, vec3 l, vec3 ambient) {
  vec2 slope = l.xy / max(l.z, 0.2);
  vec2 entry = filmP + slope * film;
  float soft = 0.8 + film * 0.25;
  float lit = clamp(0.5 - windowSdf(entry) / soft, 0.0, 1.0);
  float roomIn = 0.35 + 0.65 * clamp(0.5 - windowSdf(filmP) / (5.0 + film * 2.0), 0.0, 1.0);
  vec3 inside = ambient * roomIn * 1.2;
  vec3 key = uKeyColor * max(l.z, 0.0) * lit * 0.74;

  vec4 texel = texture(uContents, p / uSize);
  // The back panel is metallised on the inside too: satin silver in the
  // bag's own shade, rumpled by a few slow folds of its own.
  vec2 q = p * 0.014;
  float e = 0.05;
  float f0 = gnoise(q + vec2(11.3, 4.1));
  vec2 fold = vec2(
    gnoise(q + vec2(11.3 + e, 4.1)) - f0,
    gnoise(q + vec2(11.3, 4.1 + e)) - f0) / e * 0.22;
  vec3 bn = normalize(vec3(fold, 1.0));
  vec3 br = reflect(-VIEW, bn);
  // Inside the bag it is a dull mirror in the front's shade: an empty bag
  // under the lamp glowed white.
  vec3 back = BACK_ALBEDO * 0.2 * (key + inside) +
    FOIL_F0 * roughEnvironment(br, 0.62) * (0.25 + 0.4 * lit) * roomIn +
    soften(keySpecular(bn, l, 0.45, FOIL_F0) * KEY_SPECULAR * 0.6) * lit;
  if (texel.a < 1e-3) {
    return back;
  }
  vec3 albedo = unpremultiply(texel);
  vec3 sticker = albedo * (key + inside);
  // Laminated vinyl: a little gloss of its own.
  sticker += keySpecular(VIEW, l, 0.16, vec3(0.04)) * lit * 0.6;
  return mix(back, sticker, texel.a);
}

/**
 * Down into the bag through the parted zip: the metallised inside of the
 * back panel, curving away under the back track, lit by what falls in over
 * the track and sinking into shadow under the lifted front lip.
 */
vec3 slitInside(vec2 p, vec3 l, vec3 ambient) {
  float drop = max(splitY(p.x) - zipMid(), 1e-3);
  float t = clamp((p.y - zipMid()) / drop, 0.0, 1.0);
  float mouth = clamp(drop / uZip.z, 0.0, 1.0);
  // The wall turns from facing the opening to lying flat inside.
  vec3 wall = normalize(vec3(0.0, -mix(1.4, 0.15, t), 1.0));
  vec3 wr = reflect(-VIEW, wall);
  vec3 silver = FOIL_F0 * roughEnvironment(wr, 0.45) +
    keySpecular(wall, l, 0.32, FOIL_F0) * KEY_SPECULAR +
    BACK_ALBEDO * ambient * 0.2;
  // A wider mouth lets more light in; deeper, less of it reaches.
  float light = mix(1.0, 0.1, smoothstep(0.0, 1.0, t)) * (0.3 + 0.7 * mouth);
  vec3 color = silver * light * 0.6;
  // The back track's inner edge, and the contact shadow under the lip.
  color *= 0.55 + 0.45 * smoothstep(0.0, 0.12, t);
  color *= 1.0 - 0.7 * smoothstep(0.72, 1.0, t);
  return color;
}

// ---------------------------------------------------------------- main

`;
