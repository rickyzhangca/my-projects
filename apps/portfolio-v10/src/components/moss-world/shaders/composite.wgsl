import { Frame } from "./frame-struct.wgsl";
// @common-math

@group(0) @binding(0) var<uniform> frame: Frame;
@group(0) @binding(1) var sceneTex: texture_2d<f32>;
@group(0) @binding(2) var frostedTex: texture_2d<f32>;
@group(0) @binding(3) var linSamp: sampler;

struct VOut {
  @builtin(position) pos: vec4f,
};

@vertex
fn vs_main(@builtin(vertex_index) i: u32) -> VOut {
  let xy = vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2.0 - 1.0;
  var o: VOut;
  o.pos = vec4f(xy, 0.0, 1.0);
  return o;
}

// The site's glass (`src/styles/glass-tokens.css`) drawn here: its shadows and its
// rim, by day and by night. Change them there and here together.

// A CSS box-shadow's cover at `d` px outside its shape: `blur` is CSS's radius.
fn cssShadow(d: f32, blur: f32) -> f32 {
  return 1.0 - smoothstep(-blur, blur, d);
}

// `--glass-rim`, premultiplied, `t` of the way along its 135deg line: bright at
// the lit corner and its echo.
fn glassRim(t: f32, night: f32) -> vec4f {
  let a = mix(vec2f(1.0, 0.96), vec2f(1.0, 0.48), night);
  let b = mix(vec2f(1.0, 0.32), vec2f(1.0, 0.12), night);
  let c = mix(vec2f(0.0, 0.09), vec2f(1.0, 0.04), night);
  let e = mix(vec2f(1.0, 0.28), vec2f(1.0, 0.10), night);
  let f = mix(vec2f(1.0, 0.86), vec2f(1.0, 0.34), night);
  // (white, alpha) stops: the white is premultiplied before it is mixed.
  var rim = vec2f(a.x * a.y, a.y);
  rim = mix(rim, vec2f(b.x * b.y, b.y), clamp(t / 0.30, 0.0, 1.0));
  rim = mix(rim, vec2f(c.x * c.y, c.y), clamp((t - 0.30) / 0.22, 0.0, 1.0));
  rim = mix(rim, vec2f(e.x * e.y, e.y), clamp((t - 0.52) / 0.22, 0.0, 1.0));
  rim = mix(rim, vec2f(f.x * f.y, f.y), clamp((t - 0.74) / 0.26, 0.0, 1.0));
  return vec4f(vec3f(rim.x), rim.y);
}

fn applyGlassLens(
  baseColor: vec3f,
  fragCss: vec2f,
  viewportCss: vec2f,
  dpr: f32,
  rect: vec4f,
  style: vec4f
) -> vec3f {
  if (style.w < 0.5 || rect.z <= 1.0 || rect.w <= 1.0) {
    return baseColor;
  }

  let halfSize = rect.zw * 0.5;
  let p = fragCss - rect.xy - halfSize;
  let radius = min(style.x, min(halfSize.x, halfSize.y));
  let d = sdRoundBox(p, halfSize, radius);
  if (d > 32.0) {
    return baseColor;
  }

  let night = frame.theme.x;
  let halfPx = 0.5 / dpr;

  // `--glass-shadow`, outside the glass: the soft drop, the contact and a hairline.
  let drop = mix(vec3f(4.0, 14.0, 0.10), vec3f(6.0, 18.0, 0.45), night);
  let contact = mix(vec3f(1.0, 3.0, 0.06), vec3f(2.0, 5.0, 0.30), night);
  let dropD = sdRoundBox(p - vec2f(0.0, drop.x), halfSize - 2.0, max(radius - 2.0, 1.0));
  let contactD = sdRoundBox(p - vec2f(0.0, contact.x), halfSize, radius);
  let hairline = 1.0 - smoothstep(0.5 - halfPx, 0.5 + halfPx, d);
  var color = baseColor;
  color *= 1.0 - drop.z * cssShadow(dropD, drop.y);
  color *= 1.0 - contact.z * cssShadow(contactD, contact.y);
  color *= 1.0 - mix(0.08, 0.42, night) * hairline;
  if (d > halfPx) {
    return color;
  }

  // A quarter-circle bevel: flat in the middle, bending inward at the edge. What
  // it bends is wholly soft: any of the sharp glyphs left in was drawn out by
  // the bend into rays around the disc.
  let inset = max(0.0, -d);
  let x = clamp(inset / max(style.y, 2.0), 0.0, 1.0);
  let meniscus = 1.0 - sqrt(max((2.0 - x) * x, 0.0));
  let grad = sdRoundBoxNormal(p, halfSize, radius, 0.75);
  let bent = (fragCss - grad * meniscus * style.z) / viewportCss;
  var glassCol = textureSampleLevel(frostedTex, linSamp, clamp(bent, vec2f(0.001), vec2f(0.999)), 0.0).rgb;
  let luma = dot(glassCol, vec3f(0.2126, 0.7152, 0.0722));
  glassCol = clamp(vec3f(luma) + (glassCol - vec3f(luma)) * 1.18, vec3f(0.0), vec3f(1.0));

  // The fill: thinner than the site's, so the clouds are still seen through it.
  let hoverGlow = clamp(style.w - 1.0, 0.0, 1.0);
  let down = clamp(p.y / halfSize.y * 0.5 + 0.5, 0.0, 1.0);
  let veil = mix(mix(0.42, 0.30, night), mix(0.32, 0.20, night), down) + hoverGlow * 0.16;
  let fill = mix(vec3f(0.985, 0.992, 1.0), vec3f(0.025, 0.04, 0.075), night);
  glassCol = mix(glassCol, fill, veil * (1.0 - 0.4 * meniscus));

  // `--glass-shadow`, inside: a light under the top edge, a shade over the bottom one.
  let top = smoothstep(-1.0, 1.0, sdRoundBox(p - vec2f(0.0, 1.0), halfSize, radius));
  let bottom = smoothstep(-2.0, 2.0, sdRoundBox(p + vec2f(0.0, 1.0), halfSize, radius));
  glassCol *= 1.0 - mix(0.06, 0.35, night) * bottom;
  glassCol = mix(glassCol, vec3f(1.0), mix(0.85, 0.22, night) * top);

  let along = 0.5 + (p.x + p.y) / (rect.z + rect.w);
  let ring = smoothstep(-1.0 - halfPx, -1.0 + halfPx, d);
  let rim = glassRim(along, night) * ring;
  glassCol = glassCol * (1.0 - rim.a) + rim.rgb;

  return mix(color, glassCol, 1.0 - smoothstep(-halfPx, halfPx, d));
}

// The blur (CSS px) of the dock label's glass, and the frost's own (`moss-renderer-blur.ts`).
const LABEL_SIGMA: f32 = 14.0;
const FROST_SIGMA: f32 = 8.4;

// The sky behind the dock's label, softened and brightened as the CSS glass
// it stands in for (blur 14px, saturate 1.8). The page lays its veil on top.
fn applyLabel(baseColor: vec3f, sharp: vec3f, fragCss: vec2f, viewportCss: vec2f, dpr: f32) -> vec3f {
  let rect = frame.labelRect;
  let style = frame.labelStyle;
  let p = fragCss - rect.xy;
  if (style.x <= 0.0 || any(p < vec2f(-1.0)) || any(p > rect.zw + 1.0)) {
    return baseColor;
  }
  let half = vec2f(rect.z, rect.w - style.w) * 0.5;
  let bubble = sdRoundBox(p - half, half, style.y);
  let fromTip = rect.w - p.y;
  let slope = style.z / style.w;
  let pointer = max(
    (abs(p.x - half.x) - fromTip * slope) / sqrt(1.0 + slope * slope),
    fromTip - style.w - 1.0
  );
  let mask = clamp(0.5 - min(bubble, pointer) * dpr, 0.0, 1.0) * style.x;
  if (mask <= 0.0) {
    return baseColor;
  }
  // A ring of twelve, a quarter of the weight in its middle, widens the frost to the label's blur.
  let frost = FROST_SIGMA;
  let reach = sqrt(max(LABEL_SIGMA * LABEL_SIGMA - frost * frost, 0.0) * 2.0 / 0.75);
  // CSS blurs only what is within the glass, so what lies past its edge (the dark
  // iPad above it) must not stain it: the frost is read where it holds none of that.
  let inset = min(vec2f(frost), half - 1.0);
  let low = rect.xy + inset;
  let high = rect.xy + half * 2.0 - inset;
  var soft = textureSampleLevel(frostedTex, linSamp, clamp(fragCss, low, high) / viewportCss, 0.0).rgb * 0.25;
  for (var i = 0u; i < 12u; i++) {
    let angle = f32(i) * 0.5235988;
    let at = clamp(fragCss + vec2f(cos(angle), sin(angle)) * reach, low, high);
    soft += textureSampleLevel(frostedTex, linSamp, at / viewportCss, 0.0).rgb * 0.0625;
  }
  let luma = dot(soft, vec3f(0.2126, 0.7152, 0.0722));
  soft = clamp(vec3f(luma) + (soft - luma) * 1.8, vec3f(0.0), vec3f(1.0));
  // The dock's shadow, which the frost was taken without, falls on it too.
  let shade = clamp(dot(baseColor, vec3f(1.0)) / max(dot(sharp, vec3f(1.0)), 1e-3), 0.8, 1.0);
  return mix(baseColor, soft * shade, mask);
}

@fragment
fn fs_main(in: VOut) -> @location(0) vec4f {
  let viewport = frame.viewportCam.xy;
  let dpr = max(frame.scaleTime.z, 1.0);
  let uv = in.pos.xy / viewport;
  let viewportCss = viewport / dpr;
  let fragCss = in.pos.xy / dpr;

  let sceneSample = textureSampleLevel(sceneTex, linSamp, uv, 0.0);
  let alpha = clamp(sceneSample.a, 0.0, 1.0);
  var color = select(vec3f(0.0), sceneSample.rgb / max(alpha, 1e-4), alpha > 1e-4);
  if (alpha > 0.98) {
    color = applyGlassLens(color, fragCss, viewportCss, dpr, frame.lens0Rect, frame.lens0Style);
    color = applyGlassLens(color, fragCss, viewportCss, dpr, frame.lens1Rect, frame.lens1Style);
    color = applyLabel(color, sceneSample.rgb / alpha, fragCss, viewportCss, dpr);
  }

  return vec4f(clamp(color, vec3f(0.0), vec3f(1.0)) * alpha, alpha);
}
