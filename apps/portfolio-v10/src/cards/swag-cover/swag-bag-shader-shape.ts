/** GLSL for the swag bag (see swag-bag-shader.ts). The bag's outline, seals, zip band and how the zip parts. */
export const BAG_SHAPE = /* glsl */ `float sq(float x) {
  return x * x;
}

float sdRoundRect(vec2 p, vec2 center, vec2 halfSize, float radius) {
  vec2 q = abs(p - center) - halfSize + radius;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
}

/** How full the pillow is, 0..1. */
float puff() {
  return clamp(uFill / 6.0, 0.0, 1.0);
}

float bagSdf(vec2 p) {
  // A puffed pouch draws its sides and bottom in a little at the middle.
  float bow = 1.2 * puff();
  float inX = sin(PI * clamp(p.y / uSize.y, 0.0, 1.0));
  float inY = sin(PI * clamp(p.x / uSize.x, 0.0, 1.0));
  vec2 q = p;
  q.x = uSize.x * 0.5 + (p.x - uSize.x * 0.5) * (uSize.x * 0.5) / (uSize.x * 0.5 - bow * inX);
  q.y = p.y + (p.y / uSize.y) * bow * 0.6 * inY;
  return sdRoundRect(q, uSize * 0.5, uSize * 0.5, uSeals.w);
}

float windowSdf(vec2 p) {
  return sdRoundRect(p, uWindow.xy + uWindow.zw * 0.5, uWindow.zw * 0.5, uWindowRadius);
}

float bandTop() {
  return uZip.x - uZip.w;
}

float bandBottom() {
  return uZip.x + uZip.y + uZip.w;
}

/** Where the zip's two halves meet: the interlock. */
float zipMid() {
  return uZip.x + uZip.y * 0.5;
}

/** Distance into the free film from the nearest weld below the zip. */
float filmDepth(vec2 p) {
  float x = min(p.x - uSeals.x, uSize.x - uSeals.x - p.x);
  float y = min(p.y - bandBottom(), uSize.y - uSeals.z - p.y);
  return min(x, y);
}

/** 1 where the film is free to lift, 0 on the welds and above the zip. */
float freeMask(vec2 p) {
  return smoothstep(0.0, 1.2, filmDepth(p));
}

/** 1 on the knurled welds: the seals and the zip band. */
float knurlMask(vec2 p) {
  float x = min(p.x, uSize.x - p.x) - uSeals.x;
  float bottom = uSize.y - uSeals.z - p.y;
  float top = uSeals.y - p.y;
  float band = smoothstep(-0.35, 0.35, p.y - bandTop()) *
    (1.0 - smoothstep(-0.35, 0.35, p.y - bandBottom()));
  return max(max(
    max(1.0 - smoothstep(-0.35, 0.35, x), 1.0 - smoothstep(-0.35, 0.35, bottom)),
    smoothstep(-0.35, 0.35, top)), band);
}

// ---------------------------------------------------------------- the zip

float zipSegment(int index) {
  return index < 0 || index >= ZIP_SEGMENTS ? 0.0 : uZipProfile[index];
}

/** How far the front track has dropped at x, in px (Catmull-Rom). */
float parting(float x) {
  float t = (x - uSeals.x) / (uSize.x - 2.0 * uSeals.x);
  float at = t * float(ZIP_SEGMENTS) - 0.5;
  if (at <= -1.0 || at >= float(ZIP_SEGMENTS)) {
    return 0.0;
  }
  int i = int(floor(at));
  float f = at - float(i);
  float p0 = zipSegment(i - 1);
  float p1 = zipSegment(i);
  float p2 = zipSegment(i + 1);
  float p3 = zipSegment(i + 2);
  float f2 = f * f;
  float f3 = f2 * f;
  float value = 0.5 * (2.0 * p1 + (p2 - p0) * f +
    (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * f2 +
    (3.0 * p1 - p0 - 3.0 * p2 + p3) * f3);
  return max(value, 0.0) * uZip.z;
}

float panelParting(vec2 p) {
  if (uZipOpen <= 0.0) {
    return 0.0;
  }
  float spread = max(p.y - bandBottom(), 0.0) * LIP_SPREAD;
  return parting(p.x) * 0.375 +
    (parting(p.x - spread) + parting(p.x + spread)) * 0.25 +
    (parting(p.x - 2.0 * spread) + parting(p.x + 2.0 * spread)) * 0.0625;
}

/** Where the slit ends and the parted front half begins. */
float splitY(float x) {
  return zipMid() + parting(x);
}

/** How much of the front track's drop the film at material y follows. */
float follow(float y) {
  // A cantilever's deflection: all of it at the lip, none (and flat) where
  // the panel bends from.
  float s = 1.0 - clamp((y - zipMid()) / LIP_REACH, 0.0, 1.0);
  return s * s * (3.0 - s) * 0.5;
}

/**
 * The film's own coordinates under a point on the parted front panel:
 * inverts y = m + panelParting(m) * follow(m) with fixed-point steps.
 */
vec2 toFilm(vec2 p) {
  if (uZipOpen <= 0.0 || p.y <= zipMid() || p.y >= zipMid() + LIP_REACH) {
    return p;
  }
  float m = p.y;
  for (int k = 0; k < 3; k++) {
    vec2 material = vec2(p.x, max(m, zipMid()));
    m = p.y - panelParting(material) * follow(material.y);
  }
  return vec2(p.x, max(m, zipMid()));
}

// ---------------------------------------------------------------- noise

vec2 hash2(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return -1.0 + 2.0 * fract(sin(p) * 43758.5453123);
}

`;
