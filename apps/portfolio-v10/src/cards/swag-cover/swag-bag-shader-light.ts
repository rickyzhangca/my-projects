/** GLSL for the swag bag (see swag-bag-shader.ts). Microfacet shading, the studio environment, colour helpers and the night strip. */
export const BAG_LIGHT = /* glsl */ `float ggx(float nDotH, float alpha) {
  float a2 = alpha * alpha;
  float d = nDotH * nDotH * (a2 - 1.0) + 1.0;
  return a2 / (PI * d * d);
}

float smith(float nDotV, float nDotL, float alpha) {
  float k = alpha * 0.5;
  return (nDotV / (nDotV * (1.0 - k) + k)) * (nDotL / (nDotL * (1.0 - k) + k));
}

/**
 * Toward the key light from the bag, in 3D. Its azimuth alone flipped
 * round whenever the light passed over the bag's middle; the 3D direction
 * swings smoothly through overhead.
 */
vec3 keyDirection() {
  vec3 d = uKeyPos - vec3(uSize * 0.5, 0.0);
  float len = length(d);
  return len > 1e-3 ? d / len : vec3(0.0, 0.0, 1.0);
}

/**
 * The room the foil reflects: dark walls brighter on the key's side, a
 * dim ceiling, the window's softbox fixed overhead to the upper left and a
 * cool strip low on the far side. The key light is shaded on its own.
 */
vec3 environment(vec3 r, float roughness) {
  vec3 key = keyDirection();
  float w = 0.03 + roughness * 0.5;
  float toward = dot(r, key);
  float window = smoothstep(0.955 - w * 0.25, 0.99, dot(r, SOFTBOX));
  float ceiling = smoothstep(0.35 - w, 0.92, r.z);
  // The walls are never black: a tilted ridge still finds some of the room.
  vec3 room = vec3(0.07, 0.074, 0.08) + vec3(0.11) * sq(0.5 + 0.5 * toward);
  vec3 overhead = mix(vec3(0.2, 0.202, 0.21), vec3(0.42, 0.42, 0.43),
    clamp(0.5 + toward * 0.8, 0.0, 1.0));
  vec3 color = mix(room, overhead, ceiling);
  color += vec3(1.0, 0.99, 0.97) * window * 0.75;
  float strip = smoothstep(0.3, 0.7 + w, -toward) * smoothstep(0.1, 0.45, 1.0 - r.z);
  color += vec3(0.46, 0.52, 0.62) * strip * 0.5;
  return color * uEnv * uEnvTint;
}

/** A satin reflection: the room seen through a rough surface, five taps. */
vec3 roughEnvironment(vec3 r, float roughness) {
  vec3 t1 = normalize(cross(r, vec3(0.0, 1.0, 0.0)) + vec3(1e-4, 0.0, 0.0));
  vec3 t2 = cross(r, t1);
  float spread = roughness * 0.55;
  vec3 sum = environment(r, roughness);
  sum += environment(normalize(r + (t1 * 0.8 + t2 * 0.6) * spread), roughness);
  sum += environment(normalize(r + (-t1 * 0.6 + t2 * 0.8) * spread), roughness);
  sum += environment(normalize(r + (-t1 * 0.8 - t2 * 0.6) * spread), roughness);
  sum += environment(normalize(r + (t1 * 0.6 - t2 * 0.8) * spread), roughness);
  return sum * 0.2;
}

vec3 keySpecular(vec3 n, vec3 l, float alpha, vec3 f0) {
  float nDotL = max(dot(n, l), 0.0);
  float nDotV = max(n.z, 1e-3);
  if (nDotL <= 0.0) {
    return vec3(0.0);
  }
  vec3 h = normalize(l + VIEW);
  float vDotH = max(dot(VIEW, h), 0.0);
  vec3 fresnel = f0 + (1.0 - f0) * pow(1.0 - vDotH, 5.0);
  float spec = ggx(max(dot(n, h), 0.0), alpha) * smith(nDotV, nDotL, alpha) /
    (4.0 * nDotV * nDotL + 1e-4);
  return PI * spec * fresnel * nDotL * uKeyColor;
}

/** A highlight's top end, rolled off: bright, never blinding. */
vec3 soften(vec3 c) {
  return c / (1.0 + c * 0.6);
}

vec3 toLinear(vec3 c) {
  return pow(max(c, 0.0), vec3(2.2));
}

vec3 unpremultiply(vec4 texel) {
  return texel.a > 1e-3 ? toLinear(texel.rgb / texel.a) : vec3(0.0);
}

float shoulder(float x) {
  return x < 0.8 ? x : 0.8 + 0.2 * (1.0 - exp(-(x - 0.8) / 0.2));
}

// ---------------------------------------------------------------- night

// \`rigHeightColor\` (studio-rig-wgsl.ts): Turbo over 0..40px with a faint
// contour every 2px and a firmer one every 10px.
vec3 heightColor(float z) {
  float x = clamp(max(z, 0.0) / 40.0, 0.0, 1.0);
  vec4 v4 = vec4(1.0, x, x * x, x * x * x);
  vec2 v2 = v4.zw * v4.z;
  vec3 c = clamp(vec3(
    dot(v4, vec4(0.13572138, 4.61539260, -42.66032258, 132.13108234)) +
      dot(v2, vec2(-152.94239396, 59.28637943)),
    dot(v4, vec4(0.09140261, 2.19418839, 4.84296658, -14.18503333)) +
      dot(v2, vec2(4.27729857, 2.82956604)),
    dot(v4, vec4(0.10667330, 12.64194608, -60.58204836, 110.36276771)) +
      dot(v2, vec2(-89.90310912, 27.34824973))), 0.0, 1.0);
  float h = max(z, 0.0);
  float fine = abs(fract(h * 0.5 + 0.5) - 0.5);
  float coarse = abs(fract(h * 0.1 + 0.5) - 0.5);
  float line = max((1.0 - smoothstep(0.0, 0.07, fine)) * 0.14,
    (1.0 - smoothstep(0.0, 0.015, coarse)) * 0.32);
  return c * (1.0 - line);
}

float night() {
  return clamp(uStripA.w, 0.0, 1.0);
}

float stripFalloff(float distance) {
  return 1.0 / (1.0 + pow(distance * uRigScale / 1350.0, 1.5));
}

/**
 * The grazing horizon tube on the dome (\`rigStripDiffuseTap\` without its
 * top-face gradient): slopes turned toward it catch a broad sheen and the
 * flat face stays dark, as the folders' and ID-9's bodies do. With the
 * gradient the whole face lifted to a flat mid grey.
 */
vec3 stripSheen(vec3 pos, vec3 n) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 3; i++) {
    vec3 tap = mix(uStripA.xyz, uStripB.xyz, STRIP_T[i]);
    vec3 lv = tap - pos;
    float distance = length(lv);
    vec3 ld = lv / max(distance, 1e-4);
    float graze = 0.26 + 1.45 * pow(max(dot(n.xy, ld.xy), 0.0), 1.25);
    sum += mix(STRIP_COOL, STRIP_WARM, STRIP_T[i]) * STRIP_W[i] *
      max(dot(n, ld), 0.0) * graze * stripFalloff(distance);
  }
  return sum * uLook.rgb;
}

/**
 * The tube itself in the metal: how squarely a fold leans toward it, sharp
 * on the crests and broken up by the emboss, which sees a little of it on
 * every facet that faces its way.
 */
vec3 tubeGlints(vec3 pos, vec3 n, vec3 facet) {
  vec3 tap = mix(uStripA.xyz, uStripB.xyz, 0.5);
  vec2 to = normalize(tap.xy - pos.xy);
  float fold = smoothstep(0.035, 0.34, dot(n.xy, to));
  float grain = 0.45 + 1.1 * smoothstep(-0.04, 0.3, dot(facet.xy, to));
  return mix(STRIP_COOL, STRIP_WARM, 0.5) * fold * grain *
    stripFalloff(length(tap - pos)) * uLook.rgb;
}

/**
 * A cut edge catching the tube (\`evalDirectionalCutRim\`): bright where the
 * edge faces it, nothing on the far side, so the back edges melt into the
 * dark like the folders' and ID-9's.
 */
vec3 stripRim(vec2 edgeN, vec3 pos) {
  float len = length(edgeN);
  if (len < 1e-4) {
    return vec3(0.0);
  }
  vec2 e = edgeN / len;
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 3; i++) {
    vec3 tap = mix(uStripA.xyz, uStripB.xyz, STRIP_T[i]);
    vec2 to = tap.xy - pos.xy;
    float facing = max(dot(e, to / max(length(to), 1e-4)), 0.0);
    sum += mix(STRIP_COOL, STRIP_WARM, STRIP_T[i]) * STRIP_W[i] * facing * facing *
      stripFalloff(length(tap - pos));
  }
  return sum * uLook.rgb * 0.48 * (0.65 + 0.35 * clamp(uStripB.w, 0.0, 2.0));
}

// ---------------------------------------------------------------- inside

/**
 * What lies under the window: stickers resting loose on the metallised back
 * (their soft drop shadows on each other are baked into the contents), the
 * film floating a few px above them. Light reaches them only through the
 * window, so the foil around it shades them, offset by how high it floats.
 */
`;
