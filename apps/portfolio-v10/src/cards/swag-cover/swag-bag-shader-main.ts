/** GLSL for the swag bag (see swag-bag-shader.ts). The fragment entry point: shades one pixel of the bag. */
export const BAG_MAIN = /* glsl */ `// Where the film's height is read for its slope: here, and either side.
const vec2 AROUND[5] = vec2[5](
  vec2(0.0), vec2(1.0, 0.0), vec2(-1.0, 0.0), vec2(0.0, 1.0), vec2(0.0, -1.0));
const float SLOPE_REACH = 0.6;

void main() {
  vec2 p = vLocal;
  float sdf = bagSdf(p);
  float coverage = clamp(0.5 - sdf * uPixel, 0.0, 1.0);
  float split = splitY(p.x);
  float drop = split - zipMid();
  if (uLayer > 0.5) {
    // Only what lies below the parting zip: the front half of the band on.
    coverage *= clamp((p.y - (split - 0.35)) * uPixel + 0.5, 0.0, 1.0);
  }
  if (coverage <= 0.0) {
    outColor = vec4(0.0);
    return;
  }
  bool isFront = p.y >= split;
  // The film's own coordinates: the emboss, print and window travel with it.
  vec2 m = isFront ? toFilm(p) : p;

  // In a loop, not five calls: each call is a copy of all of macroHeight for
  // the GPU to compile, which held a first visit's page up by 120 ms more.
  float heights[5];
  for (int i = 0; i < 5; i++) {
    heights[i] = macroHeight(p + AROUND[i] * SLOPE_REACH);
  }
  float h = heights[0];
  vec2 grad = vec2(heights[1] - heights[2], heights[3] - heights[4]) / (2.0 * SLOPE_REACH);
  vec3 n = normalize(vec3(-grad, 1.0));
  // Normals pass: the film's dome and folds as colour, as the WebGPU
  // surfaces draw theirs.
  if (uLook.w > 0.5 && uLook.w < 1.5) {
    outColor = vec4((n * 0.5 + 0.5) * coverage, coverage);
    return;
  }

  vec3 l = normalize(uKeyPos - vec3(p, h));
  // Clay pass: the dome and folds in the matte clay the WebGPU surfaces use
  // (\`rigClayColor\`), lit by the same key.
  if (abs(uLook.w - 2.0) < 0.5) {
    float clayNight = night();
    float sky = 0.55 + 0.45 * n.z;
    vec3 hv = normalize(l + VIEW);
    float key = mix(0.5, 0.9, clayNight);
    float sheen = pow(max(dot(n, hv), 0.0), 40.0) * 0.12 * key;
    vec3 clay = vec3(0.9, 0.885, 0.86) *
      (mix(0.52, 0.3, clayNight) * sky + key * max(dot(n, l), 0.0)) + sheen;
    outColor = vec4(clamp(clay, 0.0, 1.0) * coverage, coverage);
    return;
  }
  vec3 ambient = uAmbient;
  float inWindow = clamp(0.5 - windowSdf(m) * uPixel, 0.0, 1.0);
  // Albedo, occlusion, height (\`rigDebugColor\` in the WebGPU surfaces):
  // the foil's silver, its ink and the pile seen through the window; the
  // film has no baked AO, so occlusion is open; and the film's height field,
  // so a press or the sealed air's dome reads as contours.
  if (uLook.w > 2.5) {
    vec3 debug;
    if (abs(uLook.w - 3.0) < 0.5) {
      vec3 albedo = vec3(0.80, 0.81, 0.83);
      vec4 ink = texture(uPrint, m / uSize);
      albedo = mix(albedo, ink.a > 1e-3 ? unpremultiply(ink) : albedo, ink.a);
      vec4 pile = texture(uContents, p / uSize);
      vec3 under = mix(vec3(0.80, 0.81, 0.83), pile.a > 1e-3 ? pile.rgb / pile.a : vec3(0.0), pile.a);
      debug = mix(albedo, under, inWindow);
    } else if (abs(uLook.w - 4.0) < 0.5) {
      debug = vec3(1.0);
    } else {
      debug = heightColor(h);
    }
    outColor = vec4(debug * coverage, coverage);
    return;
  }

  // Satin foil under a matte lacquer. The emboss is shaded at four
  // rotated-grid points in the pixel and averaged, so its diamonds stay
  // crisp without crawling; what it cannot resolve becomes roughness.
  float knurl = knurlMask(m);
  float resolved = embossResolved(knurl);
  float roughness = mix(0.56, 0.46, resolved);
  float alpha = mix(0.58, 0.48, resolved);
  vec3 foil = vec3(0.0);
  vec3 mn = n;
  for (int i = 0; i < 4; i++) {
    vec2 offset = RGSS[i] / uPixel;
    vec2 micro = embossSlope(m + offset, knurl);
    vec3 sn = normalize(vec3(-grad - micro, 1.0));
    vec3 sr = reflect(-VIEW, sn);
    float sDotV = max(sn.z, 1e-3);
    vec3 fresnelF = FOIL_F0 + (1.0 - FOIL_F0) * pow(1.0 - sDotV, 5.0);
    foil += fresnelF * environment(sr, roughness) +
      soften(keySpecular(sn, l, alpha, FOIL_F0) * KEY_SPECULAR);
    if (i == 0) {
      mn = sn;
    }
  }
  foil *= 0.25;
  // The lacquer: a thin diffuse layer that lifts the shadows a little.
  foil += 0.06 * (uKeyColor * max(dot(n, l), 0.0) * 0.8 + ambient);
  float nightMix = night();
  vec3 sheen = vec3(0.0);
  if (nightMix > 0.001) {
    sheen = stripSheen(vec3(p, h), n);
    // The dark room leaves the flat film dark; only its folds find the tube.
    foil *= mix(1.0, NIGHT_ROOM, nightMix);
    foil += FOIL_F0 * (sheen * NIGHT_SHEEN + tubeGlints(vec3(p, h), n, mn) * NIGHT_GLINT) * nightMix;
  }

  // Print: dead-matte black ink, laid over the emboss.
  vec4 print = texture(uPrint, m / uSize);
  if (print.a > 1e-3) {
    vec3 albedo = unpremultiply(print);
    vec3 printed = albedo * (uKeyColor * max(dot(mn, l), 0.0) * 0.9 + ambient);
    printed += keySpecular(mn, l, 0.55, vec3(0.03)) * 0.12;
    foil = mix(foil, printed, print.a);
  }

  // Clear window: glossy PET floating over the pile, no emboss.
  vec3 color = foil;
  if (inWindow > 0.0) {
    float film = filmAt(p);
    vec3 r = reflect(-VIEW, n);
    float nDotV = max(n.z, 1e-3);
    float fresnel = FILM_F0 + (1.0 - FILM_F0) * pow(1.0 - nDotV, 5.0);
    vec3 clear = underFilm(p, m, film, l, ambient) * (1.0 - fresnel) +
      fresnel * environment(r, 0.05) +
      soften(keySpecular(n, l, 0.045, vec3(FILM_F0)) * 0.04) +
      0.012 * (ambient + uKeyColor * 0.25);
    if (nightMix > 0.001) {
      // The clear film has the same folds, and the pile lies in its shade.
      clear *= mix(1.0, NIGHT_PILE, nightMix);
      clear += tubeGlints(vec3(p, h), n, n) * NIGHT_FILM_GLINT * nightMix;
    }
    color = mix(foil, clear, inWindow);
  }
  // The metallisation ends in a fine dark line around the window.
  float ws = windowSdf(m);
  float line = 1.0 - smoothstep(0.0, 0.9, abs(ws));
  color *= 1.0 - 0.22 * line;
  if (nightMix > 0.001 && abs(ws) < 2.5) {
    // The foil's cut edge around the window: it faces into the window.
    vec2 wg = vec2(
      windowSdf(m + vec2(0.5, 0.0)) - windowSdf(m - vec2(0.5, 0.0)),
      windowSdf(m + vec2(0.0, 0.5)) - windowSdf(m - vec2(0.0, 0.5)));
    float edge = 1.0 - smoothstep(0.35, 1.25, abs(ws - 0.5));
    color += edge * stripRim(-wg, vec3(p, h)) * NIGHT_WINDOW_RIM * nightMix;
  }

  // The slit of a parted zip shows the inside of the bag.
  if (drop > 0.05) {
    float slit = smoothstep(zipMid() - 0.3, zipMid() + 0.3, p.y) *
      (1.0 - smoothstep(split - 0.3, split + 0.3, p.y));
    color = mix(color, slitInside(p, l, ambient), slit);
    // The cut edge of the parted front track catches a line of light.
    float lip = exp(-sq((p.y - split - 0.45) / 0.45)) * smoothstep(0.0, 1.5, drop);
    color += lip * 0.3 * (ambient + uKeyColor * max(l.z, 0.0) * 0.5);
  }

  // The die-cut edge catches a thin line of light.
  float rim = 1.0 - smoothstep(0.0, 1.3, -sdf);
  color += rim * 0.1 * (ambient + uKeyColor * max(l.z, 0.0) * 0.4) * (1.0 - 0.7 * nightMix);
  if (nightMix > 0.001 && sdf > -NIGHT_HALO_REACH) {
    vec2 sg = vec2(
      bagSdf(p + vec2(0.5, 0.0)) - bagSdf(p - vec2(0.5, 0.0)),
      bagSdf(p + vec2(0.0, 0.5)) - bagSdf(p - vec2(0.0, 0.5)));
    vec3 catchLight = stripRim(sg, vec3(p, h));
    // A crisp hairline on the die-cut edge, and the light it pipes a few px
    // into the seal, as the folders' rims glow.
    float hairline = 1.0 - smoothstep(0.2, 1.0, -sdf);
    float halo = exp(sdf / NIGHT_HALO_WIDTH);
    color += catchLight * (hairline * NIGHT_RIM + halo * NIGHT_HALO) * nightMix;
  }

  color = vec3(shoulder(color.r), shoulder(color.g), shoulder(color.b));
  color = pow(clamp(color, 0.0, 1.0), vec3(1.0 / 2.2));
  outColor = vec4(color * coverage, coverage);
}
`;
