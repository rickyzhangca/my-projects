import { Frame } from "./frame-struct.wgsl";
// @common-math

@group(0) @binding(0) var<uniform> frame: Frame;
@group(0) @binding(1) var cloudColTex: texture_2d<f32>;
@group(0) @binding(2) var linSamp: sampler;

struct VOut {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
};

@vertex
fn vs_main(@builtin(vertex_index) i: u32) -> VOut {
  let xy = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  var o: VOut;
  o.pos = vec4f(xy * 2.0 - 1.0, 0.0, 1.0);
  o.uv = vec2f(xy.x, 1.0 - xy.y);
  return o;
}

@fragment
fn fs_main(in: VOut) -> @location(0) vec4f {
  let c = readCloud(cloudColTex, linSamp, in.uv, frame.theme.x, frame.transition.x);

  let v = (in.uv - vec2f(0.5)) * vec2f(1.12, 0.88);
  var rgb = c.rgb * (1.0 - 0.04 * pow(clamp(dot(v, v) * 2.2, 0.0, 1.0), 1.6));
  rgb += (hash1(in.pos.xy) - 0.5) / 255.0;
  let alpha = clamp(c.a, 0.0, 1.0);
  return vec4f(clamp(rgb, vec3f(0.0), vec3f(1.0)) * alpha, alpha);
}
