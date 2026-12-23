import {
  RIG_PI,
  StudioRig,
  rigStripTint,
  rigIsNormalsPass,
  rigPassIs,
  rigIsClayPass,
  rigIsDebugPass,
  rigDebugColor,
  rigClayColor,
  rigNormalColor,
  rigSrgbToLinear,
  rigToneMapLinearToSrgb,
  evalNocturneIrradiance,
  rigStripDir2D
} from "../rig/studio-rig.wgsl";

// @receiver-shadows

// Real 3D constructive rigid-origami paper airplane renderer:
//   - Pass 0 (`vsShadowAtlas` / `fsShadowAtlas`): projects the live 3D origami
//     triangle buffer onto z = 0 from 16 Vogel-disk area-light samples into a
//     4 x 4 depth-tested r8unorm shadow atlas — zero multi-layer over-darkening,
//     zero variant jumps, continuous soft shadows through every fold step!
//   - Pass 1 (`vsShadow` / `fsShadow`): composites the resolved and filtered
//     area-light shadow onto the shadow's canvas.
//   - Pass 2 (`vsFoldMap`): while the sheet folds, the paper nearest the lamp,
//     for the shadow its own flaps lay on it, and (`vsLayerMap`) the paper
//     nearest the eye, for the fine shade along each layer's edge.
//   - Pass 3 (`vsMesh` / `fsMesh`): 4x MSAA depth-tested double-sided 3D origami
//     mesh with one shared crisp-white graph-paper sheet, Cycles UV camber/AO/PRT,
//     Day desk lamp & Nocturne StudioRig HDR + AgX, and all 6 Render passes.
//     Its targets cover only the rectangle the paper takes (`region`), and
//     `fsBody` lays the resolved picture on the canvas pixel for pixel.

// The room's dimming, for a canvas laid above the room layer (the flight
// overlay). Zero strength on the desk, which the room layer dims itself.
struct RoomTint {
  // xy: lamp in viewport px, z: pool radius px, w: strength (0 = off).
  lamp: vec4f,
  // xy: viewport px per framebuffer pixel.
  pixel: vec4f,
  offsets: vec4f,
  colors: array<vec4f, 4>,
}

struct PlaneUniforms {
  // xy: canvas origin in world px, zw: canvas span in world px.
  viewport: vec4f,
  // xy: perspective eye XY in world px, z: eye Z (1000), w: uniform model scale.
  camera: vec4f,
  // xyz: plane pivot in world px (z = altitude above desk), w: lamp intensity.
  planePos: vec4f,
  // xyz: desk lamp position in world px, w: shadow reach cap (> 0 for card canvas, 0 for full viewport).
  light: vec4f,
  // x: body opacity (0..1), y: shadow opacity (0..1), z: shadow margin edge fade (> 0 on card), w: foldProgress (0..1).
  params: vec4f,
  // Orthonormal rotation rows in xyz; rotX.w is the mesh's maximum world
  // height, rotY.w its minimum (a leaning sheet dips below the desk), rotZ.w
  // how far it is lit by an open sky (0 on the desk, 1 in Moss World).
  rotX: vec4f,
  rotY: vec4f,
  rotZ: vec4f,
  // World-consistent StudioRig in canvas world px.
  rig: StudioRig,
  // Up to 4 elevated neighbor proxies casting soft shadows onto the plane.
  casters: array<ShadowCaster, 4>,
  outlines: ShadowOutlines,
  room: RoomTint,
  // What the mesh's targets cover. xy: origin, zw: span, in world px.
  region: vec4f,
  // The same origin in canvas pixels, for laying it on the canvas.
  regionPixel: vec4f,
  // The fold map. xy: its centre on the desk, z: half its span, w: 1 while the
  // sheet is on its way between flat and folded, else 0.
  foldMap: vec4f,
}

@group(0) @binding(0) var<uniform> u: PlaneUniforms;
fn outlinePair(i: u32) -> vec4f { return u.outlines[i]; }
// Single physical 8.5 x 11 sheet: Layer 0 = front (with fixed handwriting), Layer 1 = back.
@group(0) @binding(1) var sheetTex: texture_2d_array<f32>;
@group(0) @binding(2) var sheetSampler: sampler;
// Variant Cycles UV maps (faded smoothly by foldWeight so foldProgress = 0 is 100% seamless).
@group(0) @binding(3) var mapsTex: texture_2d_array<f32>;
@group(0) @binding(4) var prtTex: texture_2d_array<f32>;

// The projected atlas during resolve, then a single coverage tile; the
// resolved mesh for `fsBody`.
@group(1) @binding(0) var shadowAtlasTex: texture_2d<f32>;
@group(1) @binding(1) var foldTex: texture_depth_2d;
@group(1) @binding(2) var foldSampler: sampler_comparison;
@group(1) @binding(3) var layerTex: texture_depth_2d;

const PRT_MAX: f32 = 1.35;
const PRT_RING_EL: f32 = 0.52359878; // 30°
const PRT_RING_SIN: f32 = 0.5;
const PRT_CLAY_ALBEDO: f32 = 0.85;

const LAMP_COLOR = vec3f(1.0, 0.985, 0.96);
const SHADOW_TINT = vec3f(0.11, 0.14, 0.23);
const NOCTURNE_SHADOW_TINT = vec3f(0.008, 0.016, 0.031);
const SHADOW_DEPTH = 1.16;
const MAX_REACH_PER_LIFT = 1.65;

// Sheet physical dimensions in local px (8.5 x 11" at 36 px/in).
const SHEET_W: f32 = 306.0;
const SHEET_L: f32 = 396.0;

fn toWorld(v: vec3f) -> vec3f {
  return vec3f(
    dot(u.rotX.xyz, v),
    dot(u.rotY.xyz, v),
    dot(u.rotZ.xyz, v),
  );
}

fn toLocal(v: vec3f) -> vec3f {
  return u.rotX.xyz * v.x + u.rotY.xyz * v.y + u.rotZ.xyz * v.z;
}

fn projectWorld(worldP: vec3f) -> vec4f {
  let eye = u.camera.xyz;
  let nearDz = 80.0;
  let farDz = eye.z + 200.0;
  let dz = max(eye.z - worldP.z, nearDz);
  let w = dz / eye.z;
  let projXY = eye.xy + (worldP.xy - eye.xy) / w;
  let ndcXY = ((projXY - u.region.xy) / u.region.zw) * vec2f(2.0, -2.0) + vec2f(-1.0, 1.0);
  let zClip = ((dz - nearDz) / (farDz - nearDz)) * (farDz / eye.z);
  return vec4f(ndcXY * w, zClip, w);
}

fn hash21(p: vec2f) -> f32 {
  let q = fract(p * vec2f(0.1031, 0.1030));
  let r = q + dot(q, q.yx + 33.33);
  return fract((r.x + r.y) * r.x);
}

fn noised(p: vec2f) -> vec3f {
  let i = floor(p);
  let f = fract(p);
  let u2 = f * f * (3.0 - 2.0 * f);
  let du = 6.0 * f * (1.0 - f);
  let a = hash21(i);
  let b = hash21(i + vec2f(1.0, 0.0));
  let c = hash21(i + vec2f(0.0, 1.0));
  let d = hash21(i + vec2f(1.0, 1.0));
  let k = a - b - c + d;
  return vec3f(
    a + (b - a) * u2.x + (c - a) * u2.y + k * u2.x * u2.y,
    du * vec2f(b - a + k * u2.y, c - a + k * u2.x),
  );
}

fn lampFalloff(worldP: vec3f) -> f32 {
  let lamp = u.light.xyz;
  let nocturne = clamp(u.rig.stripA.w, 0.0, 1.0);
  let span = mix(lamp.z * 1.9, max(lamp.z * 6.4, 900.0), nocturne);
  return 1.0 / (1.0 + pow(length(lamp - worldP) / max(span, 1.0), 2.0));
}

// Variant-independent smooth lamp clamp so shadows never jump during unfold/refold
// and never clip against the card canvas overhang when the mouse is far away.
const NIGHT_LAMP_LIFT = 8.0;
fn shadowLampAt() -> vec3f {
  let lamp = u.light.xyz;
  let margin = u.light.w;
  if (margin <= 0.5) {
    return lamp;
  }
  let center = u.planePos.xy;
  let rel = lamp.xy - center;
  let nocturne = clamp(u.rig.stripA.w, 0.0, 1.0);
  let scale = max(u.camera.w, 0.1);
  let foldProg = clamp(u.params.w, 0.0, 1.0);
  let halfExtent = 200.0 * scale;
  let top = max(u.planePos.z, 0.0) + mix(4.0, 74.0, foldProg) * scale;
  let maxReach = max(margin - 52.0, 24.0);
  let reach = min(top * mix(MAX_REACH_PER_LIFT, 2.0, nocturne), maxReach);
  let maxDist = reach * max(lamp.z - top, 1.0) / max(top, 1.0) - halfExtent;
  let dist = length(rel);
  var day = lamp;
  if (dist > maxDist && dist >= 1e-4) {
    day = vec3f(center + rel * (max(maxDist, 0.0) / dist), lamp.z);
  }
  // The night's tube is lower than the folded plane: rays through it meet no
  // desk, and the shadow burst out all round. A light as far as `reach` asks,
  // and well above, throws it away from the tube instead.
  let above = max(top, 1.0) * NIGHT_LAMP_LIFT;
  let away = reach * (NIGHT_LAMP_LIFT - 1.0);
  let night = vec3f(center + rel / max(dist, 1e-4) * away, above);
  return mix(day, night, nocturne);
}

fn roomStopAt(t: f32) -> vec4f {
  let o = u.room.offsets;
  let c = u.room.colors;
  if (t <= o.x) {
    return c[0];
  }
  if (t <= o.y) {
    return mix(c[0], c[1], (t - o.x) / max(o.y - o.x, 1e-4));
  }
  if (t <= o.z) {
    return mix(c[1], c[2], (t - o.y) / max(o.z - o.y, 1e-4));
  }
  if (t <= o.w) {
    return mix(c[2], c[3], (t - o.z) / max(o.w - o.z, 1e-4));
  }
  return c[3];
}

// Lays the room's normal-blended tone over premultiplied output as it would
// lie over this surface on the desk: colour * (1 - a) + tone * a * alpha.
fn applyRoom(premul: vec4f, origin: vec2f, pixel: vec2f) -> vec4f {
  let strength = u.room.lamp.w;
  if (strength <= 0.0 || premul.a <= 0.0 || rigIsNormalsPass(u.rig) || rigIsDebugPass(u.rig)) {
    return premul;
  }
  let screen = origin + pixel * u.room.pixel.xy;
  let stop = roomStopAt(length(screen - u.room.lamp.xy) / max(u.room.lamp.z, 1.0));
  let a = stop.a * strength;
  return vec4f(premul.rgb * (1.0 - a) + stop.rgb * (a * premul.a), premul.a);
}

// ---------------------------------------------------------------------------
// Pass 0: 16-Sample Vogel-Disk Area-Light 3D Mesh Projection into 4x4 Atlas
// ---------------------------------------------------------------------------
struct MeshVertexIn {
  @location(0) localPos: vec3f,
  @location(1) localNormal: vec3f,
  @location(2) uv: vec2f,
  @location(3) panelInfo: vec4f,
}

@vertex
fn vsShadowAtlas(
  in: MeshVertexIn,
  @builtin(instance_index) inst: u32,
) -> @builtin(position) vec4f {
  let scale = max(u.camera.w, 0.1);
  let worldPos = u.planePos.xyz + toWorld(in.localPos * scale);
  let sLamp = shadowLampAt();
  let nocturne = clamp(u.rig.stripA.w, 0.0, 1.0);

  // 16-point golden-angle Vogel disk across the lamp's physical diffuser.
  let idx = f32(inst & 15u);
  let r = sqrt((idx + 0.5) / 16.0);
  let theta = idx * 2.39996323;
  let disk = vec2f(cos(theta), sin(theta)) * r;

  let lightRadius = mix(64.0, 150.0, nocturne) * scale;
  let lampSampleXY = sLamp.xy + disk * lightRadius;
  let h = max(worldPos.z, 0.0);
  let dz = max(sLamp.z - h, 28.0);
  // Exact ray projection from area-light sample onto z = 0, plus a 1.8px micro-
  // kernel so z = 0 contact edges stay anti-aliased and velvety smooth.
  let projXY = worldPos.xy + (worldPos.xy - lampSampleXY) * (h / dz) + disk * (1.8 * scale);

  let ndcXY = ((projXY - u.viewport.xy) / u.viewport.zw) * vec2f(2.0, -2.0) + vec2f(-1.0, 1.0);
  // Constant depth 0.5 with depthCompare = "less" (cleared to 1.0) ensures even
  // 16 overlapping paper layers write 1.0 at most ONCE per light sample!
  return vec4f(ndcXY, 0.5, 1.0);
}

@fragment
fn fsShadowAtlas() -> @location(0) f32 {
  return 1.0;
}

// ---------------------------------------------------------------------------
// Pass 1: Composite 16-Tile Area-Light Shadow onto Main Canvas
// ---------------------------------------------------------------------------
struct ShadowVertexOut {
  @builtin(position) position: vec4f,
  @location(0) worldXY: vec2f,
}

@vertex
fn vsShadow(@builtin(vertex_index) index: u32) -> ShadowVertexOut {
  let corner = vec2f(f32(index & 1u), f32(index >> 1u));
  var out: ShadowVertexOut;
  out.position = vec4f(corner * vec2f(2.0, -2.0) + vec2f(-1.0, 1.0), 0.999, 1.0);
  out.worldXY = u.viewport.xy + corner * u.viewport.zw;
  return out;
}

// All tiles have the same kernel and edge clamp, so the two linear filters
// can run on the mean coverage instead of on sixteen separate silhouettes.
@fragment
fn fsShadowResolve(@builtin(position) pixel: vec4f) -> @location(0) f32 {
  let tileDim = textureDimensions(shadowAtlasTex) / 4u;
  var occ = 0.0;
  for (var i = 0u; i < 16u; i++) {
    let origin = vec2u(i & 3u, i >> 2u) * tileDim;
    occ += textureLoad(shadowAtlasTex, origin + vec2u(pixel.xy), 0).r;
  }
  return occ / 16.0;
}

fn filterShadowTile(pixel: vec2f, axis: vec2f) -> f32 {
  let tileDim = vec2f(textureDimensions(shadowAtlasTex));
  let lo = vec2f(0.5);
  let hi = tileDim - lo;
  let scale = max(u.camera.w, 0.1);
  let height = max(u.rotX.w, 0.0);
  let nocturne = clamp(u.rig.stripA.w, 0.0, 1.0);
  let radius = mix(64.0, 150.0, nocturne) * scale;
  let spread = radius * height / max(shadowLampAt().z - height, 28.0) + 1.8 * scale;
  // Sample spacing grows with projected source size, not output resolution.
  let sigma = max(vec2f(0.65), spread * 0.25 * tileDim / u.viewport.zw);
  var coverage = 0.0;
  var weightSum = 0.0;
  for (var i = -4; i <= 4; i++) {
    let distance = f32(i) * 0.75;
    let weight = exp(-0.5 * distance * distance);
    let uv = clamp(pixel + axis * sigma * distance, lo, hi) / tileDim;
    coverage += textureSampleLevel(shadowAtlasTex, sheetSampler, uv, 0.0).r * weight;
    weightSum += weight;
  }
  return coverage / weightSum;
}

@fragment
fn fsShadowFilterX(@builtin(position) pixel: vec4f) -> @location(0) f32 {
  return filterShadowTile(pixel.xy, vec2f(1.0, 0.0));
}

@fragment
fn fsShadowFilterY(@builtin(position) pixel: vec4f) -> @location(0) f32 {
  return filterShadowTile(pixel.xy, vec2f(0.0, 1.0));
}

@fragment
fn fsShadow(in: ShadowVertexOut) -> @location(0) vec4f {
  let hideShadow = rigIsNormalsPass(u.rig)
    || rigPassIs(u.rig, 3.0)
    || rigPassIs(u.rig, 5.0);
  if (hideShadow || u.params.y <= 0.001) {
    return vec4f(0.0);
  }

  let tileDim = vec2f(textureDimensions(shadowAtlasTex));
  let pad = vec2f(1.5) / tileDim;
  let localUv = clamp(
    (in.worldXY - u.viewport.xy) / u.viewport.zw,
    pad,
    vec2f(1.0) - pad,
  );
  let occ = textureSampleLevel(shadowAtlasTex, sheetSampler, localUv, 0.0).r;

  let deskWorld = vec3f(in.worldXY, 0.0);
  let nocturne = clamp(u.rig.stripA.w, 0.0, 1.0);
  let lift = max(u.planePos.z, 0.0);
  let falloff = lampFalloff(deskWorld);
  let altitudeFade = 1.0 / (1.0 + lift * 0.0085);
  let dayStrength = (0.115 + 0.185 * falloff) * 0.96;
  let nightStrength = clamp(0.5 + 0.4 * falloff, 0.0, 0.82);
  let strength = mix(dayStrength, nightStrength, nocturne) * altitudeFade;

  var borderFade = 1.0;
  if (u.params.z > 0.5) {
    let edgeX = min(in.worldXY.x - u.viewport.x, u.viewport.x + u.viewport.z - in.worldXY.x);
    let edgeY = min(in.worldXY.y - u.viewport.y, u.viewport.y + u.viewport.w - in.worldXY.y);
    borderFade = smoothstep(0.0, 60.0, min(edgeX, edgeY));
  }

  let shadow = occ * strength * borderFade * u.params.y * u.planePos.w;
  let shadowTint = mix(SHADOW_TINT, NOCTURNE_SHADOW_TINT, nocturne);
  let alpha = min(shadow * SHADOW_DEPTH, 1.0);
  return applyRoom(vec4f(shadowTint * alpha, alpha), u.viewport.xy, in.position.xy);
}

// ---------------------------------------------------------------------------
// Pass 2: What the Folding Sheet Keeps From Itself
// ---------------------------------------------------------------------------
// The bake knows the finished plane's shadows on itself. On the way there a
// flap standing over the sheet left no mark on it, and looked laid on rather
// than folded.

// The lamp that casts them: the desk shadow's, kept well above a raised flap.
fn foldLampAt() -> vec3f {
  let lamp = shadowLampAt();
  let lift = max(u.rotX.w * 2.5 / max(lamp.z, 1.0), 1.0);
  let center = u.planePos.xy;
  return vec3f(center + (lamp.xy - center) * lift, lamp.z * lift);
}

// How far off the desk, as the lamp projects it: a point at height h lands
// `foldDepth` times its offset from the lamp further out. Over a flat face it
// changes evenly across the desk, so a face can be followed exactly.
fn foldDepth(height: f32, lampZ: f32) -> f32 {
  return height / max(lampZ - height, 1.0);
}

// `foldDepth` into the map: from x = 0.95 at the lowest paper, y less per unit,
// to 0.05 at the highest.
fn foldScale(lampZ: f32) -> vec2f {
  let low = foldDepth(u.rotY.w, lampZ);
  let high = foldDepth(max(u.rotX.w, u.rotY.w + 1.0), lampZ);
  let perDepth = 0.9 / (high - low);
  return vec2f(0.95 + low * perDepth, perDepth);
}

@vertex
fn vsFoldMap(in: MeshVertexIn) -> @builtin(position) vec4f {
  let scale = max(u.camera.w, 0.1);
  let worldPos = u.planePos.xyz + toWorld(in.localPos * scale);
  let lamp = foldLampAt();
  let depth = foldDepth(worldPos.z, lamp.z);
  let ground = worldPos.xy + (worldPos.xy - lamp.xy) * depth;
  let ndcXY = (ground - u.foldMap.xy) / u.foldMap.z * vec2f(1.0, -1.0);
  let w = 1.0 / (1.0 + depth);
  let map = foldScale(lamp.z);
  return vec4f(ndcXY * w, w * map.x - (1.0 - w) * map.y, w);
}

const FOLD_SEARCH_TAPS = 12;
const FOLD_TAPS = 28;

fn foldTap(i: i32, count: i32) -> vec2f {
  let r = sqrt((f32(i) + 0.5) / f32(count));
  let theta = f32(i) * 2.39996323;
  return vec2f(cos(theta), sin(theta)) * r;
}

// The share of the lamp that other paper keeps from this point. The penumbra
// widens with the gap to what casts it, and closes up at the crease.
fn foldShadow(worldPos: vec3f, faceNormal: vec3f) -> f32 {
  if (u.foldMap.w <= 0.0) {
    return 0.0;
  }
  let scale = max(u.camera.w, 0.1);
  let lamp = foldLampAt();
  let map = foldScale(lamp.z);
  let depth = foldDepth(worldPos.z, lamp.z);
  let ground = worldPos.xy + (worldPos.xy - lamp.xy) * depth;
  let ray = worldPos - lamp;
  let facing = dot(faceNormal, ray);
  let least = 0.1 * length(ray);
  let slope = faceNormal.xy / select(max(facing, least), min(facing, -least), facing < 0.0);
  // Layers lying on each other are hairs apart: only a gap casts.
  let bias = 1.2 * scale / max(lamp.z - worldPos.z, 1.0);
  let span = u.foldMap.z * 2.0;
  let size = vec2f(textureDimensions(foldTex));
  let texel = span / size.x;
  let lampRadius = mix(64.0, 110.0, clamp(u.rig.stripA.w, 0.0, 1.0)) * scale;
  let reach = max(lampRadius * (foldDepth(u.rotX.w, lamp.z) - depth), texel * 2.0);
  let base = (ground - u.foldMap.xy) / span + vec2f(0.5);

  var gap = 0.0;
  var blockers = 0.0;
  for (var i = 0; i < FOLD_SEARCH_TAPS; i++) {
    let offset = foldTap(i, FOLD_SEARCH_TAPS) * reach;
    let texelAt = clamp((base + offset / span) * size, vec2f(0.0), size - 1.0);
    let caster = (map.x - textureLoad(foldTex, vec2i(texelAt), 0)) / map.y;
    let between = caster - depth - dot(slope, offset);
    if (between > bias) {
      gap += between;
      blockers += 1.0;
    }
  }
  if (blockers < 0.5) {
    return 0.0;
  }
  let penumbra = max(lampRadius * gap / blockers, texel * 1.5);
  var lit = 0.0;
  for (var i = 0; i < FOLD_TAPS; i++) {
    let offset = foldTap(i, FOLD_TAPS) * penumbra;
    let reference = map.x - (depth + dot(slope, offset) + bias) * map.y;
    lit += textureSampleCompareLevel(foldTex, foldSampler, base + offset / span, reference);
  }
  return 1.0 - lit / f32(FOLD_TAPS);
}

// The folding sheet from straight above, for telling which layer lies on which.
@vertex
fn vsLayerMap(in: MeshVertexIn) -> @builtin(position) vec4f {
  let scale = max(u.camera.w, 0.1);
  let worldPos = u.planePos.xyz + toWorld(in.localPos * scale);
  let ndcXY = (worldPos.xy - u.planePos.xy) / u.foldMap.z * vec2f(1.0, -1.0);
  let rise = (worldPos.z - u.rotY.w) / layerRange();
  return vec4f(ndcXY, 0.95 - 0.9 * rise, 1.0);
}

fn layerRange() -> f32 {
  return max(u.rotX.w - u.rotY.w, 1.0);
}

// How far the paper in a texel of the layer map lies above the face through
// `spot`, in px of the sheet. Bare desk is stored as 1, below any paper.
fn layerGap(at: vec2i, spot: vec2f, slope: vec2f, height: f32, texel: f32) -> f32 {
  let texelAt = clamp(at, vec2i(0), vec2i(textureDimensions(layerTex)) - 1);
  let paper = u.rotY.w + (0.95 - textureLoad(layerTex, texelAt, 0)) / 0.9 * layerRange();
  let offset = (vec2f(texelAt) + 0.5 - spot) * texel;
  return (paper - height - dot(slope, offset)) / max(u.camera.w, 0.1);
}

// How far a layer's edge shades the paper it lies on, in texels of the map
// (0.6 px of the sheet each).
const CONTACT_REACH = 3;
const CONTACT_RING = array<vec2i, 8>(
  vec2i(3, 0), vec2i(2, 2), vec2i(0, 3), vec2i(-2, 2),
  vec2i(-3, 0), vec2i(-2, -2), vec2i(0, -3), vec2i(2, -2),
);

// The fine shade along the edge of a layer lying on this one: without it a
// closed flap could not be seen until it lifted, and came out of a blank sheet.
// Every texel is compared where it was drawn, so that layers a thirtieth of a
// px apart are told from each other on a leaning sheet. A flap about to lie
// open has no edge at its crease, only a gap that grows from nothing: carried
// back to this point (`step`) that is no height, while a layer's is.
fn foldContact(worldPos: vec3f, faceNormal: vec3f) -> f32 {
  let level = smoothstep(0.4, 0.75, abs(faceNormal.z));
  if (u.foldMap.w <= 0.0 || level <= 0.0) {
    return 0.0;
  }
  let slope = -faceNormal.xy / faceNormal.z;
  let span = u.foldMap.z * 2.0;
  let size = f32(textureDimensions(layerTex).x);
  let texel = span / size;
  let spot = ((worldPos.xy - u.planePos.xy) / span + vec2f(0.5)) * size;
  let home = vec2i(floor(spot));

  // Nearly all of the sheet has no edge in reach: an edge that has covers some
  // of these eight.
  var found = false;
  for (var i = 0; i < 8 && !found; i++) {
    let at = home + CONTACT_RING[i];
    found = layerGap(at, spot, slope, worldPos.z, texel) >= 0.012;
  }
  if (!found) {
    return 0.0;
  }

  var shade = 0.0;
  var total = 0.0;
  for (var y = -CONTACT_REACH; y <= CONTACT_REACH; y++) {
    for (var x = -CONTACT_REACH; x <= CONTACT_REACH; x++) {
      let at = home + vec2i(x, y);
      let away = vec2f(at) + 0.5 - spot;
      let distance = length(away);
      let near = 1.0 - distance / (f32(CONTACT_REACH) + 0.5);
      if (near <= 0.0 || distance < 0.3) {
        continue;
      }
      let weight = near * near;
      total += weight;
      let height = layerGap(at, spot, slope, worldPos.z, texel);
      if (height < 0.012) {
        continue;
      }
      let beyond = vec2i(round(away / distance * 2.0));
      let further = layerGap(at + beyond, spot, slope, worldPos.z, texel);
      let growth = max(further - height, 0.0) / length(vec2f(beyond));
      let step = height - growth * distance;
      shade += weight * smoothstep(0.012, 0.03, step) * (1.0 - smoothstep(1.0, 9.0, height));
    }
  }
  return clamp(shade / max(total, 1e-4) * 2.0, 0.0, 1.0) * level;
}

// ---------------------------------------------------------------------------
// Pass 3: Hardware 4x MSAA 3D Rigid-Origami Triangle Mesh
// ---------------------------------------------------------------------------
struct MeshVertexOut {
  @builtin(position) position: vec4f,
  @location(0) worldPos: vec3f,
  @location(1) worldNormal: vec3f,
  @location(2) uv: vec2f,
  @location(3) panelInfo: vec4f,
}

@vertex
fn vsMesh(in: MeshVertexIn) -> MeshVertexOut {
  let scale = max(u.camera.w, 0.1);
  let worldPos = u.planePos.xyz + toWorld(in.localPos * scale);
  let worldNormal = normalize(toWorld(in.localNormal));
  var out: MeshVertexOut;
  out.position = projectWorld(worldPos);
  out.worldPos = worldPos;
  out.worldNormal = worldNormal;
  out.uv = in.uv;
  out.panelInfo = in.panelInfo;
  return out;
}

fn evalPlanePrt(uv: vec2f, layer: i32, lLocal: vec3f) -> vec2f {
  let raw0 = textureSampleLevel(prtTex, sheetSampler, uv, layer * 2, 0.0);
  let raw1 = textureSampleLevel(prtTex, sheetSampler, uv, layer * 2 + 1, 0.0);
  let p0 = raw0 * raw0 * PRT_MAX;
  let p1 = raw1 * raw1 * PRT_MAX;

  let az = atan2(lLocal.y, lLocal.x);
  let sector = fract(az / (RIG_PI * 2.0)) * 6.0;
  let i0 = u32(floor(sector)) % 6u;
  let i1 = (i0 + 1u) % 6u;
  let frac = fract(sector);

  var r0 = p0.x;
  switch i0 {
    case 0u: { r0 = p0.x; }
    case 1u: { r0 = p0.y; }
    case 2u: { r0 = p0.z; }
    case 3u: { r0 = p0.w; }
    case 4u: { r0 = p1.x; }
    default: { r0 = p1.y; }
  }
  var r1 = p0.x;
  switch i1 {
    case 0u: { r1 = p0.x; }
    case 1u: { r1 = p0.y; }
    case 2u: { r1 = p0.z; }
    case 3u: { r1 = p0.w; }
    case 4u: { r1 = p1.x; }
    default: { r1 = p1.y; }
  }
  let ring = mix(r0, r1, frac);
  let el = asin(clamp(lLocal.z, -1.0, 1.0));
  var direct = ring;
  if (el <= 0.0) {
    direct = ring * 0.15;
  } else if (el < PRT_RING_EL) {
    direct = ring * (sin(el) / PRT_RING_SIN);
  } else {
    direct = mix(ring, p1.z, (el - PRT_RING_EL) / (RIG_PI * 0.5 - PRT_RING_EL));
  }
  return vec2f(direct, p1.w);
}

// The brightest direct transfer within ~2.5 texels of uv: a max filter that
// erases features a texel or two wide.
fn planePrtOpen(uv: vec2f, layer: i32, lLocal: vec3f, center: f32) -> f32 {
  let texel = 2.5 / vec2f(textureDimensions(prtTex).xy);
  var open = center;
  open = max(open, evalPlanePrt(uv + vec2f(texel.x, 0.0), layer, lLocal).x);
  open = max(open, evalPlanePrt(uv - vec2f(texel.x, 0.0), layer, lLocal).x);
  open = max(open, evalPlanePrt(uv + vec2f(0.0, texel.y), layer, lLocal).x);
  open = max(open, evalPlanePrt(uv - vec2f(0.0, texel.y), layer, lLocal).x);
  return open;
}

fn perturbedPaperNormal(
  uv: vec2f,
  worldPos: vec3f,
  faceNormal: vec3f,
  bakedSlope: vec2f,
  foldWeight: f32,
  footprint: f32,
) -> vec3f {
  let dPdx = dpdx(worldPos);
  let dPdy = dpdy(worldPos);
  let dUVdx = dpdx(uv);
  let dUVdy = dpdy(uv);
  let det = dUVdx.x * dUVdy.y - dUVdx.y * dUVdy.x;
  let invDet = select(0.0, 1.0 / det, abs(det) > 1e-8);

  var tU = (dPdx * dUVdy.y - dPdy * dUVdx.y) * invDet;
  var tV = (-dPdx * dUVdx.x + dPdy * dUVdx.x) * invDet;
  tU = tU - faceNormal * dot(tU, faceNormal);
  let lenU = length(tU);
  let up = select(vec3f(0.0, 0.0, 1.0), vec3f(1.0, 0.0, 0.0), abs(faceNormal.z) > 0.92);
  tU = select(normalize(cross(up, faceNormal)), tU / lenU, lenU > 1e-5);
  tV = tV - faceNormal * dot(tV, faceNormal);
  let lenV = length(tV);
  tV = select(cross(faceNormal, tU), tV / lenV, lenV > 1e-5);

  let sheetPx = uv * vec2f(SHEET_W, SHEET_L);
  let res1 = smoothstep(1.0, 2.4, 2.6 / max(footprint, 0.1));
  let res2 = smoothstep(1.0, 2.4, 6.0 / max(footprint, 0.1));
  var pulp = vec2f(0.0);
  if (res1 > 0.001) {
    let n1 = noised(sheetPx / 2.6 + vec2f(4.1, 13.7));
    pulp += (n1.yz / 2.6) * (0.036 * res1);
  }
  if (res2 > 0.001) {
    let n2 = noised(sheetPx / 6.0 + vec2f(29.3, 6.2));
    pulp += (n2.yz / 6.0) * (0.024 * res2);
  }

  let slope = bakedSlope * (0.58 * foldWeight) + pulp;
  return normalize(faceNormal + tU * slope.x + tV * slope.y);
}

@fragment
fn fsMesh(in: MeshVertexOut) -> @location(0) vec4f {
  let alpha = u.params.x;
  if (alpha <= 0.001) {
    discard;
  }

  let uvDx = dpdx(in.uv);
  let uvDy = dpdy(in.uv);
  let footprint = max(length(dpdx(in.worldPos.xy)), length(dpdy(in.worldPos.xy)));
  let eye = u.camera.xyz;
  let v = normalize(eye - in.worldPos);
  // World-space front-facing check smoothly tracks physical sheet front (Layer 0)
  // vs back (Layer 1) continuously through every 180° fold without jumps!
  let isFront = dot(in.worldNormal, v) >= 0.0;
  let faceNormal = normalize(select(-in.worldNormal, in.worldNormal, isFront));
  let layer = select(1, 0, isFront);

  // Smoothly fade folded-pose Cycles camber, AO, and PRT to 0 before the 3D
  // fuselage opens flat (foldProgress <= 0.65) so flat unfolding & variant swap
  // at foldProgress = 0 are 100.000% seamless!
  let foldWeight = smoothstep(0.65, 1.0, clamp(u.params.w, 0.0, 1.0));

  let maps = textureSampleLevel(mapsTex, sheetSampler, in.uv, layer, 0.0);
  let bakedSlope = (maps.rg - vec2f(0.5)) * 2.0;
  let opticalDensity = maps.b;
  let bakedAo = maps.a;

  let n = perturbedPaperNormal(
    in.uv,
    in.worldPos,
    faceNormal,
    bakedSlope,
    foldWeight,
    footprint,
  );

  if (rigIsNormalsPass(u.rig)) {
    return vec4f(rigNormalColor(n) * alpha, alpha);
  }
  let lamp = u.light.xyz;
  if (rigIsClayPass(u.rig)) {
    return applyRoom(
      vec4f(rigClayColor(u.rig, n, in.worldPos, lamp) * alpha, alpha),
      u.region.xy,
      in.position.xy,
    );
  }

  // Along the sheet, not the screen: one level for both ways either blurred a
  // tilted wing's grid or let it break into stripes.
  let baseAlbedo = textureSampleGrad(sheetTex, sheetSampler, in.uv, layer, uvDx, uvDy).rgb;

  let nocturne = clamp(u.rig.stripA.w, 0.0, 1.0);
  let cardZ = max(in.worldPos.z, 0.0);
  let rShadow = evalReceiverShadowNocturne(
    in.worldPos.xy,
    cardZ,
    lamp,
    u.casters,
    nocturne,
  );

  let panelAo = mix(1.0, in.panelInfo.y, foldWeight);
  // AO is omnidirectional: spreading it further outlined every flap edge.
  let cyclesAo = mix(1.0, mix(0.88, 1.0, bakedAo), foldWeight);
  let ao = clamp(panelAo * cyclesAo, 0.84, 1.0);

  if (rigIsDebugPass(u.rig)) {
    let dbg = rigDebugColor(u.rig, baseAlbedo, ao * (1.0 - rShadow.alpha), cardZ);
    return vec4f(dbg * alpha, alpha);
  }

  let l = normalize(lamp - in.worldPos);
  let lLocal = normalize(toLocal(l));
  let falloff = lampFalloff(in.worldPos);
  let foldOcclusion = foldShadow(in.worldPos, faceNormal) * (1.0 - foldWeight);
  let foldEdge = foldContact(in.worldPos, faceNormal) * (1.0 - foldWeight);
  let prt = evalPlanePrt(in.uv, layer, lLocal);
  let prtNorm = clamp(prt.x / PRT_CLAY_ALBEDO, 0.0, 1.22);
  let prtSky = clamp(prt.y / PRT_CLAY_ALBEDO, 0.72, 1.05);
  let translucency = (1.0 - clamp(opticalDensity, 0.3, 1.0)) * 0.14;
  // How much of the lamp the folded layers above keep from this texel: the
  // baked irradiance against what the bare face would get. Where another
  // layer blocks the lamp the bake is the only thing that knows, so it takes
  // over there; elsewhere the analytic wrap keeps the paper's soft response.
  // Judged from the brightest of nearby taps, so the bake's thin dark lines
  // along flap edges and UV seams (which outlined the nose like a drawn
  // triangle) do not count; a pocket a layer really shades stays dark.
  let faceNdl = max(dot(faceNormal, l), 0.0);
  let prtOpen = clamp(planePrtOpen(in.uv, layer, lLocal, prt.x) / PRT_CLAY_ALBEDO, 0.0, 1.22);
  let prtOcclusion = clamp(1.0 - prtOpen / max(faceNdl, 0.12), 0.0, 1.0) * foldWeight;
  let prtWeight = mix(0.25, 0.7, smoothstep(0.15, 0.6, prtOcclusion));

  // Day Desk Lamp shading: crisp bright natural white bond/graph paper (zero
  // yellow cast!), soft Oren-Nayar diffuse wrap, and restrained tonal range.
  var lampLit = baseAlbedo;
  if (nocturne < 0.999) {
    let flatLight = normalize(lamp - vec3f(in.worldPos.xy, 0.0));
    let ndl = max(dot(n, l), 0.0);
    let wrap = max((dot(n, l) + 0.56) / 1.56, 0.0);
    let analytic = mix(ndl, wrap, 0.48 + translucency);
    let litResponse = mix(analytic, mix(analytic, prtNorm, prtWeight), foldWeight);
    let delta = (litResponse - flatLight.z) * rShadow.direct;
    // A layer's shadow on the one below may go deeper than open shading.
    let toneFloor = mix(0.92, 0.86, smoothstep(0.2, 0.7, prtOcclusion));
    // Thin bond paper lit from behind: a face turned from the lamp glows a
    // little with the light through it, more through one layer than a stack.
    let transmitted = max(-dot(faceNormal, l), 0.0) * (1.0 - clamp(opticalDensity, 0.3, 1.0))
      * 0.08 * falloff * rShadow.direct * foldWeight;
    let tone = clamp(0.985 + delta * (0.17 + 0.12 * falloff) + transmitted, toneFloor, 1.012);
    let skyBounce = mix(1.0, 0.95 + 0.06 * prtSky, foldWeight);
    let foldShade = (1.0 - foldOcclusion * (0.09 + 0.1 * falloff)) * (1.0 - 0.2 * foldEdge);
    let shaded = tone * ao * skyBounce * foldShade * (1.0 - rShadow.alpha);
    let halfway = normalize(l + v);
    let nh = max(dot(n, halfway), 0.0);
    let sheen = pow(nh, 12.0) * 0.008 * falloff * rShadow.direct;
    let neutralTint = mix(
      vec3f(0.982, 0.986, 0.996),
      vec3f(1.0),
      clamp(litResponse + 0.25, 0.0, 1.0),
    );
    lampLit = clamp(baseAlbedo * shaded * neutralTint + LAMP_COLOR * sheen, vec3f(0.0), vec3f(0.992));
  }

  // Nocturne 2-light dark-studio Linear-HDR + AgX path (clean neutral white stock).
  var lit = lampLit;
  if (nocturne > 0.001) {
    let nocturneGlow = max(u.rig.stripB.w, 0.0);
    let glowGain = 0.76 + 0.24 * clamp(nocturneGlow, 0.0, 2.0);
    let albedoLin = rigSrgbToLinear(baseAlbedo);

    let stripDir2D = rigStripDir2D(in.worldPos.xy, u.rig);
    let stripDirLocal = normalize(toLocal(normalize(vec3f(stripDir2D, 0.28))));
    let prtStrip = evalPlanePrt(in.uv, layer, stripDirLocal);
    let prtVis = mix(1.0, clamp(prtStrip.x / (PRT_CLAY_ALBEDO * 0.65), 0.24, 1.15), foldWeight);

    let studio = evalNocturneIrradiance(
      in.worldPos.xy,
      cardZ,
      n,
      v,
      u.rig,
      0.78,
      vec3f(0.030),
      rShadow.direct * prtVis,
    );

    let ndv = max(dot(n, v), 0.0);
    let fresnelEdge = pow(1.0 - ndv, 3.0) * 0.13 * glowGain * rShadow.direct * prtVis;

    // A tube this low lights each flap by which way it leans, and what the
    // near ones let past fades across the sheet. Without this the folded
    // plane was one even grey, as if cut from card.
    let lean = dot(n.xy, stripDir2D) * foldWeight;
    let along = dot(in.worldPos.xy - u.planePos.xy, stripDir2D) / (190.0 * max(u.camera.w, 0.1));
    // At rest the plane leans on its keel, both wings turned from the tube
    // (`lean` about -0.45 and -0.56). Under a light on the horizon those few
    // degrees are the difference between lit and not: past -0.42 it goes fast.
    // The fade across the sheet stays when it opens flat.
    let rake = mix(1.0, 2.1 * exp(9.0 * min(lean + 0.42, 0.0)) * (1.0 + 0.5 * max(lean + 0.42, 0.0)), foldWeight)
      * exp(0.55 * clamp(along, -1.2, 1.2));

    let hdr = albedoLin * ao * (
      studio.ambient * (0.64 * mix(1.0, prtSky, foldWeight * 0.7)) * (1.0 - rShadow.alpha) * mix(1.0, rake, 0.65)
      + studio.directDiffuse * (1.06 * glowGain) * rake
    )
      + studio.specular * 0.42
      + rigStripTint(u.rig) * fresnelEdge * albedoLin;

    // Neither the grid nor the back's paler print can be read in this light,
    // so while it folds the unprinted side is a shade duller.
    let turned = mix(select(0.8, 1.0, isFront), 1.0, foldWeight);
    let nocturneLit = rigToneMapLinearToSrgb(hdr * turned * (1.0 - 0.5 * foldOcclusion) * (1.0 - 0.8 * foldEdge));
    lit = mix(lampLit, nocturneLit, nocturne);
  }

  // Above the cloud there is light all round: the sun or the moon overhead,
  // the sky, and the white deck below throwing it back. A wing turned from
  // the sun is only a little cooler. The desk's tube, low on one side, left
  // the plane black for half of every round.
  if (u.rotZ.w > 0.001) {
    let facing = smoothstep(0.1, 0.8, max(dot(n, l), 0.0));
    let sunlit = mix(vec3f(0.89, 0.905, 0.93), vec3f(0.955, 0.955, 0.95), facing);
    let moonlit = mix(vec3f(0.38, 0.43, 0.56), vec3f(0.53, 0.57, 0.66), facing);
    let open = mix(sunlit, moonlit, nocturne);
    lit = mix(lit, baseAlbedo * open * mix(1.0, ao, 0.6), u.rotZ.w);
  }

  let color = mix(baseAlbedo, transmittedLight(lit, rShadow), u.planePos.w);
  return applyRoom(vec4f(color * alpha, alpha), u.region.xy, in.position.xy);
}

@fragment
fn fsBody(@builtin(position) pixel: vec4f) -> @location(0) vec4f {
  return textureLoad(shadowAtlasTex, vec2i(pixel.xy - u.regionPixel.xy), 0);
}
