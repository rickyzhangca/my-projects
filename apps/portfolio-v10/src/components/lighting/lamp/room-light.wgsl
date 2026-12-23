// The lamp's pool of light over the page, laid on with premultiplied alpha.
// It spans a thousand pixels and only 35 of the screen's levels, so it is
// dithered before it is rounded: a small canvas scaled up showed as stripes
// and blotches across the bare desk.
struct Room {
  // The lamp, px of this canvas; one over the pool's radius; how much of it.
  lamp: vec4f,
  falloff: array<vec4f, 33>,
}

@group(0) @binding(0) var<uniform> room: Room;

@vertex
fn vs(@builtin(vertex_index) index: u32) -> @builtin(position) vec4f {
  let corner = vec2f(f32(index & 1u), f32(index >> 1u));
  return vec4f(corner * 2.0 - 1.0, 0.0, 1.0);
}

// Interleaved gradient noise, as the desk's own dither, half a level each way.
fn noise(at: vec2f) -> f32 {
  return fract(52.9829189 * fract(dot(at, vec2f(0.06711056, 0.00583715)))) - 0.5;
}

@fragment
fn fs(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let out = min(length(at.xy - room.lamp.xy) * room.lamp.z, 1.0) * 32.0;
  let step = min(u32(out), 31u);
  let tone = mix(room.falloff[step], room.falloff[step + 1u], out - f32(step));
  let grain = vec4f(vec3f(noise(at.xy + vec2f(47.0, 17.0))), noise(at.xy));
  return clamp(tone * room.lamp.w + grain / 255.0, vec4f(0.0), vec4f(1.0));
}
