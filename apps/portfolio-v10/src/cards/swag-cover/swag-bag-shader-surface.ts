/** GLSL for the swag bag (see swag-bag-shader.ts). The film's height: noise, baked folds, the dome and the emboss slopes. */
export const BAG_SURFACE = /* glsl */ `float gnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = dot(hash2(i), f);
  float b = dot(hash2(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0));
  float c = dot(hash2(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0));
  float d = dot(hash2(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

// ---------------------------------------------------------------- heights

/**
 * A texture sampled with a cubic B-spline, in four bilinear taps: smooth
 * enough for finite-difference normals.
 */
float bspline(sampler2D tex, vec2 p, float cell, vec2 grid) {
  vec2 t = p / cell - 0.5;
  vec2 i = floor(t);
  vec2 f = t - i;
  vec2 f2 = f * f;
  vec2 f3 = f2 * f;
  vec2 w0 = (1.0 - 3.0 * f + 3.0 * f2 - f3) / 6.0;
  vec2 w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0;
  vec2 w2 = (1.0 + 3.0 * f + 3.0 * f2 - 3.0 * f3) / 6.0;
  vec2 w3 = f3 / 6.0;
  vec2 g0 = w0 + w1;
  vec2 g1 = w2 + w3;
  vec2 h0 = (i - 1.0 + w1 / g0 + 0.5) / grid;
  vec2 h1 = (i + 1.0 + w3 / g1 + 0.5) / grid;
  float a = texture(tex, vec2(h0.x, h0.y)).r;
  float b = texture(tex, vec2(h1.x, h0.y)).r;
  float c = texture(tex, vec2(h0.x, h1.y)).r;
  float d = texture(tex, vec2(h1.x, h1.y)).r;
  return g0.y * (g0.x * a + g1.x * b) + g1.y * (g0.x * c + g1.x * d);
}

/** Film height from the simulation. */
float filmAt(vec2 p) {
  return bspline(uFilm, p, uCell, uGrid);
}

/** The baked folds, in px. The texture's texels sit on the grid points. */
float foldsAt(vec2 p) {
  float grey = bspline(uFolds, p + uFoldCell * 0.5, uFoldCell, uFoldGrid);
  return (grey * 255.0 - 128.0) / uFoldScale;
}

/** The baked sealing marks, in px. */
float processAt(vec2 p) {
  float grey = bspline(uProcess, p + uProcessCell * 0.5, uProcessCell, uProcessGrid);
  return (grey * 255.0 - 128.0) / uProcessScale;
}

/**
 * The zip band across y: a raised strip of welded flange with crisp
 * shoulders, two rounded tracks and the interlock line between them.
 */
float bandHeight(float y) {
  float band = smoothstep(bandTop() - 0.9, bandTop() + 0.6, y) *
    (1.0 - smoothstep(bandBottom() - 0.6, bandBottom() + 0.9, y));
  float backTrack = exp(-sq((y - uZip.x) / 0.95));
  float frontTrack = exp(-sq((y - uZip.x - uZip.y) / 0.95));
  float interlock = exp(-sq((y - zipMid()) / 0.32));
  return band * 0.3 + (backTrack + frontTrack) * 0.45 - interlock * 0.22;
}

/** The loose header film between the top seal and the zip: soft folds. */
float headerHeight(vec2 p) {
  float top = uSeals.y;
  float bottom = bandTop();
  float t = clamp((p.y - top) / (bottom - top), 0.0, 1.0);
  // sin(PI) is a hair below zero, and pow of a negative is NaN.
  float lift = pow(max(sin(PI * t), 0.0), 1.4);
  // Squeezed along the zip: the folds run mostly across it.
  vec2 warp = vec2(gnoise(p * 0.03 + vec2(2.0, 5.0)), gnoise(p * 0.03 + vec2(8.0, 1.0)));
  vec2 q = vec2(p.x * 0.07, p.y * 0.035) + warp * 0.9;
  float folds = gnoise(q) + 0.45 * gnoise(q * 2.3 + vec2(4.0, 9.0));
  return lift * (0.4 + folds * 0.75);
}

/**
 * The laminate's shape at p: the puffed film and its folds, the header, the
 * zip band and the lip of a parting zip. The emboss is too fine for finite
 * differences and is shaded on its own.
 */
float macroHeight(vec2 p) {
  float split = splitY(p.x);
  bool isFront = p.y >= split;
  vec2 m = isFront ? toFilm(p) : p;
  float free = freeMask(m);
  float h = filmAt(p);

  // Folds baked from the cloth simulation, slackening as the air leaves.
  h += free * foldsAt(m) * FOLD_GAIN * (0.45 + 0.55 * puff());
  // A stiff laminate never lies quite flat: long, gentle undulations.
  h += free * gnoise(m * 0.016 + vec2(3.1, 0.7)) * 0.5;

  // How the welds were made: the puckers they pulled into the film, the
  // jaw's groove and bead where they end, the corners and the window step.
  h += processAt(m);

  if (m.y < bandTop() + 0.5) {
    h += headerHeight(m) * smoothstep(uSeals.y - 0.2, uSeals.y + 0.6, m.y);
    // The top seal's inner edge: a crisp pressed line.
    h -= 0.25 * exp(-sq((m.y - uSeals.y - 0.3) / 0.45));
  }
  float across = smoothstep(uSeals.x - 1.0, uSeals.x + 1.0, p.x) *
    smoothstep(uSeals.x - 1.0, uSeals.x + 1.0, uSize.x - p.x);
  h += bandHeight(m.y) * mix(0.6, 1.0, across);

  if (isFront && uZipOpen > 0.0 && m.y < zipMid() + LIP_REACH) {
    // The lip follows the track exactly; deeper film shares the bend
    // sideways rather than carrying a vertical crease down the panel.
    h += panelParting(m) * LIP_LIFT * follow(m.y) * across;
  }

  // A pressing fingertip: the simulation dents the film; this rounds it.
  vec2 toFinger = p - uFinger.xy;
  h -= uFinger.z * 0.6 * exp(-dot(toFinger, toFinger) / 300.0);
  return h;
}

/** Slope of the emboss at p: a diamond knurl of flat-faceted pyramids. */
vec2 knurlSlope(vec2 p, float pitch, float tilt) {
  vec2 diagonal = vec2(p.x + p.y, p.x - p.y) * 0.70710678 / pitch;
  vec2 f = fract(diagonal) - 0.5;
  vec2 a = abs(f);
  // Which facet: the diagonal farther from the apex wins, blended over a
  // narrow band so the ridges are rounded, not knife edges.
  float w = smoothstep(-0.07, 0.07, a.x - a.y);
  vec2 round_ = smoothstep(0.0, 0.08, a) * (1.0 - smoothstep(0.42, 0.5, a));
  vec2 su = -sign(f) * round_;
  vec2 du = su.x * vec2(1.0, 1.0) * 0.70710678;
  vec2 dv = su.y * vec2(1.0, -1.0) * 0.70710678;
  return tilt * mix(dv, du, w);
}

/** How much of the emboss can be drawn, by its pitch in device px. */
float embossResolved(float knurl) {
  float pitch = mix(EMBOSS_PITCH, KNURL_PITCH, knurl) * uPixel;
  return smoothstep(1.3, 2.6, pitch);
}

vec2 embossSlope(vec2 p, float knurl) {
  float resolved = embossResolved(knurl);
  float pitch = mix(EMBOSS_PITCH, KNURL_PITCH, knurl);
  float tilt = mix(EMBOSS_TILT, KNURL_TILT, knurl) * resolved;
  return knurlSlope(p, pitch, tilt);
}

// ---------------------------------------------------------------- light

`;
