import { Frame } from "./frame-struct.wgsl";
// @common-math

@group(0) @binding(0) var<uniform> frame: Frame;
@group(0) @binding(1) var curTex: texture_2d<f32>;
@group(0) @binding(2) var prevTex: texture_2d<f32>;
@group(0) @binding(3) var anisoSamp: sampler;
@group(0) @binding(4) var linSamp: sampler;
// The clouds as last drawn, with softer copies in its mips.
@group(0) @binding(5) var cloudTex: texture_2d<f32>;

// The mesh is tools/blender/ipad-pro-bake.py's: world px about the body's
// centre, x right, y down, z to the viewer, the cover glass at z = 0.
const EYE_DISTANCE = 2200.0;
const UNITS_PER_PX = 64.0;
const NORMAL_STEPS = 2047.0;
// Depth 0 and 1, as shares of the eye's distance.
const NEAR = 0.2;
const FAR = 2.0;

// `MATERIALS` in the bake.
const MAT_ALU = 0u;
const MAT_FRONT = 1u;
const MAT_LENS = 5u;

struct VOut {
  @builtin(position) pos: vec4f,
  @location(0) local: vec3f,
  // Kept inside their triangle: past its edge they would glitter.
  @location(1) @interpolate(perspective, centroid) world: vec3f, // turned, from the iPad's centre
  @location(2) @interpolate(perspective, centroid) normal: vec3f, // turned
  @location(3) @interpolate(perspective, centroid) ao: f32,
  @location(4) @interpolate(flat, either) material: u32,
};

fn turn(v: vec3f) -> vec3f {
  return frame.ipadAxisX.xyz * v.x + frame.ipadAxisY.xyz * v.y + frame.ipadAxisZ.xyz * v.z;
}

fn unpackNormal(packed: vec2i) -> vec3f {
  let e = vec2f(packed) / NORMAL_STEPS;
  var n = vec3f(e, 1.0 - abs(e.x) - abs(e.y));
  let fold = max(-n.z, 0.0);
  n.x += select(fold, -fold, n.x >= 0.0);
  n.y += select(fold, -fold, n.y >= 0.0);
  return normalize(n);
}

@vertex
fn vs_main(@location(0) packed: vec4i, @location(1) normal: vec2i) -> VOut {
  let local = vec3f(packed.xyz) / UNITS_PER_PX;
  let p = turn(local) * max(frame.ipadTilt.z, 0.01);
  let w = max(EYE_DISTANCE - p.z, NEAR * EYE_DISTANCE) / EYE_DISTANCE;
  let centre = frame.ipadTransform.xy + frame.ipadSprite.zw + vec2f(0.0, frame.transition.w);
  let depth = FAR * (w - NEAR) / (FAR - NEAR);

  var o: VOut;
  o.pos = vec4f(worldToNdc(centre + p.xy / w) * w, depth, w);
  o.local = local;
  o.world = p;
  o.normal = turn(unpackNormal(normal));
  o.ao = f32(packed.w & 255) / 255.0;
  o.material = u32(packed.w >> 8u);
  return o;
}

@fragment
fn fs_depth() -> @location(0) vec4f {
  return vec4f(0.0);
}

const OBSIDIAN = vec3f(0.0157, 0.0196, 0.0275); // #040507
const SUN_RISE = 0.85; // z of the light's direction over its (unit) ground vector
// How far below the iPad the clouds it mirrors lie, and how much of the sky
// overhead is thin cloud (world px, share).
const CLOUD_DROP = 420.0;

struct Surface {
  f0: vec3f,
  diffuse: vec3f,
  rough: f32,
};

fn toLinear(c: vec3f) -> vec3f {
  return pow(max(c, vec3f(0.0)), vec3f(2.2));
}

// The clouds at a point of the world, from the copy as soft as `rough`.
fn cloudAt(world: vec2f, rough: f32) -> vec3f {
  let px = (world - frame.viewportCam.zw) * frame.scaleTime.x + frame.viewportCam.xy * 0.5;
  // Past the picture's edge the sky goes on as its mirror image.
  let uv = 1.0 - abs(1.0 - abs(px / frame.viewportCam.xy) % 2.0);
  let last = f32(textureNumLevels(cloudTex) - 1u);
  return toLinear(textureSampleLevel(cloudTex, linSamp, uv, clamp(0.3 + sqrt(rough), 0.0, 1.0) * last).rgb);
}

// The clouds and the sky between them, from far enough to blend.
fn skyAverage() -> vec3f {
  return mix(vec3f(0.50, 0.60, 0.76), vec3f(0.018, 0.027, 0.056), frame.theme.x);
}

// What the iPad sees in a direction (linear): the clouds beneath it, the open
// sky above them, and a bright band of haze where they meet.
fn environment(world: vec3f, dir: vec3f, rough: f32) -> vec3f {
  let night = frame.theme.x;
  // Bead-blasted metal scatters too widely to show any one cloud: only
  // polished parts mirror them, the rest takes the sky's average colour.
  let matt = smoothstep(0.08, 0.3, rough);
  var below = skyAverage();
  var high = below;
  if (matt < 1.0) {
    let place = frame.ipadTransform.xy + world.xy;
    let mirrored = cloudAt(place + dir.xy / max(-dir.z, 0.28) * CLOUD_DROP, rough);
    // High thin cloud, so still glass has something to mirror.
    let thin = cloudAt(place * 0.7 + frame.viewportCam.zw * 0.3 - dir.xy * 900.0, max(rough, 0.12));
    below = mix(mirrored, below, matt);
    high = mix(thin, high, matt);
  }
  let zenith = mix(vec3f(0.028, 0.085, 0.29), vec3f(0.013, 0.022, 0.056), night);
  let haze = mix(vec3f(0.62, 0.80, 1.06), vec3f(0.040, 0.062, 0.125), night);
  let up = clamp(dir.z, 0.0, 1.0);
  var above = mix(haze, zenith, pow(up, 0.55));
  above = mix(above, high, 0.42 * smoothstep(0.05, 0.5, up));
  // The air around the sun glows, which rakes a gradient across flat metal.
  let near = max(dot(dir, sunDirection()), 0.0);
  let glow = mix(vec3f(1.0, 0.94, 0.84), vec3f(0.15, 0.19, 0.31), night);
  above += glow * mix(0.25, 0.85, matt) * pow(near, 5.0);
  // Rough metal takes in half the sky at once, so no patch of deep blue: a wide
  // slope from the side of the sun to the side away from it, which slides over
  // the flat back as it turns.
  let side = 0.5 + 0.5 * dot(dir, normalize(vec3f(sunDirection().xy, 0.0)));
  let dome = mix(vec3f(0.50, 0.58, 0.70), vec3f(0.022, 0.032, 0.062), night);
  let slope = mix(0.4, 1.7, side);
  above = mix(above, dome * slope + glow * 0.3 * pow(near, 3.0), matt);
  below = mix(below, below * slope, matt);
  let blur = 0.06 + rough * 0.5;
  return mix(below, above, smoothstep(-blur, blur, dir.z));
}

// The light a matt face gathers from all of that.
fn skylight(n: vec3f) -> vec3f {
  let night = frame.theme.x;
  let above = mix(vec3f(0.30, 0.46, 0.78), vec3f(0.010, 0.017, 0.042), night);
  return mix(skyAverage(), above, 0.5 + 0.5 * n.z);
}

fn fresnel(f0: vec3f, rough: f32, ndv: f32) -> vec3f {
  return f0 + (max(vec3f(1.0 - rough), f0) - f0) * pow(1.0 - ndv, 5.0);
}

// How much of its surroundings a surface returns, for its roughness (Karis).
fn envReflectance(f0: vec3f, rough: f32, ndv: f32) -> vec3f {
  let r = rough * vec4f(-1.0, -0.0275, -0.572, 0.022) + vec4f(1.0, 0.0425, 1.04, -0.04);
  let a = min(r.x * r.x, exp2(-9.28 * ndv)) * r.x + r.y;
  let ab = vec2f(-1.04, 1.04) * a + r.zw;
  return f0 * ab.x + ab.y;
}

fn sunGlint(s: Surface, n: vec3f, v: vec3f, l: vec3f) -> vec3f {
  let h = normalize(l + v);
  let ndh = max(dot(n, h), 0.0);
  let ndl = max(dot(n, l), 0.0);
  let ndv = max(dot(n, v), 1e-3);
  let a = max(s.rough * s.rough, 0.03);
  let a2 = a * a;
  let q = ndh * ndh * (a2 - 1.0) + 1.0;
  let visible = 0.5 / (ndl * sqrt(ndv * ndv * (1.0 - a2) + a2) + ndv * sqrt(ndl * ndl * (1.0 - a2) + a2) + 1e-4);
  return fresnel(s.f0, 0.0, max(dot(h, v), 0.0)) * a2 / (PI * q * q) * visible * ndl;
}

fn sunDirection() -> vec3f {
  return normalize(vec3f(normalize(frame.worldSun.zw), SUN_RISE));
}

fn sunColour() -> vec3f {
  return mix(vec3f(3.1, 2.95, 2.7), vec3f(0.34, 0.42, 0.62), frame.theme.x);
}

fn shade(s: Surface, world: vec3f, n: vec3f, v: vec3f, ao: f32) -> vec3f {
  let l = sunDirection();
  let ndv = clamp(dot(n, v), 0.0, 1.0);
  let r = reflect(-v, n);
  // Crevices also hide part of what a mirror would see.
  let hidden = clamp(pow(ndv + ao, exp2(-16.0 * s.rough - 1.0)) - 1.0 + ao, 0.0, 1.0);
  let sun = sunColour() * mix(0.25, 1.0, ao);
  var c = s.diffuse * (skylight(n) * ao + sun * max(dot(n, l), 0.0) / PI);
  c += envReflectance(s.f0, s.rough, ndv) * environment(world, r, s.rough) * hidden;
  // No sun on the cover glass: a white disc over the pictures is all anyone
  // would look at. Elsewhere it stays a sheen, short of a flare.
  if (s.f0.r < 0.01) {
    return c;
  }
  let glint = sunGlint(s, n, v, l) * sun;
  return c + glint / (1.0 + luminance(glint));
}

// Each material's reflectance and roughness, and its diffuse colour.
const GLOSS = array<vec4f, 11>(
  vec4f(0.128, 0.128, 0.132, 0.46), // alu: anodised, space grey
  vec4f(0.007, 0.007, 0.008, 0.05), // front
  vec4f(0.520, 0.530, 0.545, 0.18), // polished
  vec4f(0.035, 0.035, 0.035, 0.50), // plastic
  vec4f(0.030, 0.030, 0.030, 0.60), // dark
  vec4f(0.040, 0.040, 0.040, 0.06), // lens
  vec4f(0.050, 0.050, 0.050, 0.32), // barrel
  vec4f(0.040, 0.040, 0.040, 0.08), // camera
  vec4f(0.050, 0.042, 0.055, 0.07), // lidar
  vec4f(0.050, 0.050, 0.050, 0.30), // flash
  vec4f(0.240, 0.245, 0.260, 0.50), // etch
);
const DIFFUSE = array<vec3f, 11>(
  vec3f(0.012),
  vec3f(0.0),
  vec3f(0.0),
  vec3f(0.048, 0.049, 0.052),
  vec3f(0.006),
  vec3f(0.002),
  vec3f(0.006),
  vec3f(0.004),
  vec3f(0.006, 0.004, 0.006),
  vec3f(0.620, 0.560, 0.400),
  vec3f(0.030),
);

fn surfaceOf(material: u32, ndv: f32) -> Surface {
  let gloss = GLOSS[material];
  var s = Surface(gloss.rgb, DIFFUSE[material], gloss.a);
  if (material == MAT_LENS) {
    // The coating on a lens turns from violet to green towards its rim.
    s.f0 = mix(vec3f(0.03, 0.09, 0.075), vec3f(0.075, 0.035, 0.16), smoothstep(0.35, 0.95, ndv));
  }
  return s;
}

// The model's screen corners ease into the straight sides instead of starting
// as a circle's arc: a superellipse of this power, which reaches farther along
// the sides than a circle cutting the corner as deep (within 0.02 world px of
// the model's outline, a circle within 0.1).
const CORNER_POWER: f32 = 2.5;
const CORNER_REACH: f32 = 1.209;

// About the distance to a box with the screen's corners.
fn sdScreenBox(p: vec2f, b: vec2f) -> f32 {
  let reach = min(frame.ipadBody.z * CORNER_REACH, min(b.x, b.y));
  let q = abs(p) - b + vec2f(reach);
  let bent = pow(max(q, vec2f(0.0)), vec2f(CORNER_POWER));
  return pow(bent.x + bent.y, 1.0 / CORNER_POWER) + min(max(q.x, q.y), 0.0) - reach;
}

// The screenshot covers the screen's top media box (MOSS_MEDIA_BOX, in
// frame.theme.yz as world px: its inset and its foot), cropped to it; the rest
// of the screen is solid obsidian under the DOM title and blurb. The picture's four corners take the screen's own
// curve (sdScreenBox), so its top ones sit exactly in the screen's corners.
// Changing slides pages the pictures sideways as one strip,
// SLIDE_GAP apart, as the iOS Photos app does.
const SLIDE_GAP: f32 = 20.0;

// The screen's uv, and how it changes from pixel to pixel.
struct ScreenUv {
  at: vec2f,
  dx: vec2f,
  dy: vec2f,
};

// The picture at screen uv (already shifted for paging): rgb, and how much of
// the pixel it covers.
fn sampleScreenMedia(
  tex: texture_2d<f32>,
  uv: ScreenUv,
  shift: f32,
  fit: vec2f,
  hasTex: f32,
  aa: f32
) -> vec4f {
  let at = uv.at + vec2f(shift, 0.0);
  let screenHalf = frame.ipadHalf.xy;
  let screenSize = screenHalf * 2.0;
  let inset = frame.theme.y / screenSize;
  let mediaUv = vec4f(inset, 1.0 - inset.x, frame.theme.z / screenSize.y);
  let boxSize = mediaUv.zw - mediaUv.xy;
  let texUv = ((at - mediaUv.xy) / boxSize - vec2f(0.5)) * fit + vec2f(0.5);
  let scale = fit / boxSize;
  let sharp = textureSampleGrad(tex, anisoSamp, clamp(texUv, vec2f(0.001), vec2f(0.999)), uv.dx * scale, uv.dy * scale).rgb;
  let boxCenterPx = ((mediaUv.xy + mediaUv.zw) * 0.5 - vec2f(0.5)) * screenSize;
  let imageHalfPx = min(boxSize * screenHalf / fit, boxSize * screenHalf);
  let dImage = sdScreenBox((at - vec2f(0.5)) * screenSize - boxCenterPx, imageHalfPx);
  return vec4f(sharp, (1.0 - smoothstep(-aa, aa, dImage)) * hasTex);
}

// The media box itself, standing still while the pictures page through it:
// a window with the same rounded corners, so a picture cut by the box's side
// mid-swipe keeps round corners there too.
fn mediaWindow(local: vec2f, aa: f32) -> f32 {
  let screenHalf = frame.ipadHalf.xy;
  let top = frame.theme.y;
  let foot = frame.theme.z;
  let center = vec2f(0.0, (top + foot) * 0.5 - screenHalf.y);
  let boxHalf = vec2f(screenHalf.x - top, (foot - top) * 0.5);
  return 1.0 - smoothstep(-aa, aa, sdScreenBox(local - center, boxHalf));
}

// A pixel of the screenshot as linear light. A lit screen is the brightest
// thing in the night sky, but a white page would glare there, so bright pixels
// dim a little (white to about nine tenths) while a dark page keeps its
// contrast. Measured by the brightest channel: by luminance a vivid pink dimmed
// less than the white around it, and seemed to glow.
fn screenLight(c: vec3f) -> vec3f {
  let peak = max(c.r, max(c.g, c.b));
  return toLinear(c * frame.screenStyle.x / (1.0 + 0.13 * frame.theme.x * peak));
}

// What the screen shows, in linear light. The picture, the window and the
// screen share their corners, so a pixel there is covered by the least of
// them: multiplied, they would cut it again and again and leave a ragged edge.
fn screenPicture(local: vec2f, dx: vec2f, dy: vec2f, aa: f32) -> vec3f {
  let size = frame.ipadHalf.xy * 2.0;
  let uv = ScreenUv(local / size + vec2f(0.5), dx / size, dy / size);
  let slideMix = clamp(frame.screenFlags.z, 0.0, 1.0);
  let slideDir = frame.screenFlags.w;
  // One page: a picture's width plus the gap. Next (slideDir 1) comes in
  // from the right and pushes the old one out to the left.
  let page = 1.0 + SLIDE_GAP / max(size.x, 1.0);
  let cur = sampleScreenMedia(curTex, uv, -slideDir * page * (1.0 - slideMix), frame.slide.xy, frame.screenFlags.x, aa);
  let mask = mediaWindow(local, aa);
  var prev = vec4f(0.0);
  if (slideMix < 1.0) {
    prev = sampleScreenMedia(prevTex, uv, slideDir * page * slideMix, frame.slide.zw, frame.screenFlags.y, aa);
  }
  let ink = toLinear(OBSIDIAN);
  let paged = mix(ink, screenLight(prev.rgb), min(prev.a, mask));
  return mix(paged, screenLight(cur.rgb), min(cur.a, mask));
}

// Rolls the brightest light off softly, and leaves dark tones as they are.
fn rollOff(c: vec3f) -> vec3f {
  return select(c, 1.0 - 0.5 * exp(1.0 - 2.0 * c), c > vec3f(0.5));
}

@fragment
fn fs_main(in: VOut) -> @location(0) vec4f {
  let dx = dpdx(in.local.xy);
  let dy = dpdy(in.local.xy);
  let alpha = clamp(frame.ipadTilt.w, 0.0, 1.0);
  let v = normalize(vec3f(0.0, 0.0, EYE_DISTANCE) - in.world);
  let n = normalize(in.normal);
  // How far the surface turns within a pixel. A bevel thinner than that would
  // catch the light in one pixel and miss it in the next: a dotted line.
  let bendX = dpdx(in.normal);
  let bendY = dpdy(in.normal);
  let bend = min(dot(bendX, bendX) + dot(bendY, bendY), 1.0);

  var c: vec3f;
  if (in.material == MAT_FRONT) {
    // The cover glass, coated against reflections, over ink or the screen.
    c = toLinear(OBSIDIAN) + rollOff(shade(surfaceOf(MAT_FRONT, 1.0), in.world, n, v, in.ao));
    if (in.local.z > -0.01) {
      let aa = clamp(0.7 * max(length(dx), length(dy)), 0.1, 2.0);
      if (sdScreenBox(in.local.xy, frame.ipadHalf.xy) < aa) {
        // The panel is bonded to the glass: its light adds to the reflection.
        let picture = screenPicture(in.local.xy, dx, dy, aa) - toLinear(OBSIDIAN);
        c += max(picture, vec3f(0.0));
      }
    }
  } else {
    var s = surfaceOf(in.material, clamp(dot(n, v), 0.0, 1.0));
    s.rough = sqrt(sqrt(min(pow(s.rough, 4.0) + 0.5 * bend, 1.0)));
    c = shade(s, in.world, n, v, in.ao);
    if (in.material == MAT_LENS) {
      // The flat cover glass over the lens mirrors the sky once more.
      let back = -frame.ipadAxisZ.xyz;
      let cover = Surface(vec3f(0.03), vec3f(0.0), 0.05);
      c += shade(cover, in.world, back, v, 1.0);
    }
    c = rollOff(c);
  }
  // Half a step of noise either way: the back's slope of light is so gentle
  // that its 8-bit steps would show as tinted bands.
  let noise = fract(52.9829189 * fract(dot(floor(in.pos.xy), vec2f(0.06711056, 0.00583715)))) - 0.5;
  let shown = pow(clamp(c, vec3f(0.0), vec3f(1.0)), vec3f(1.0 / 2.2)) + noise / 255.0;
  return vec4f(clamp(shown, vec3f(0.0), vec3f(1.0)) * alpha, alpha);
}
