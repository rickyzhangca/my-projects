// Where the slice stands on the ground: its light runs along the line it cuts
// there, crawls off over the ground, and lies mirrored in its polish.

// Half as long as the line is, px.
float getChord() {
  vec2 size = max(uSlice.xy, vec2(0.5));
  float low = getTearPlace(vec2(0.0)).y;
  return size.x * sqrt(max(1.0 - low * low, 0.0));
}

// Lightning over the ground from along the line, on a new way every beat.
float getCrawl(vec2 p, float chord, float metre) {
  float bolts = 0.0;
  for (int i = 0; i < 7; i += 1) {
    float beat = uTime * 11.0 + float(i) * 0.43;
    float seed = floor(beat) * 5.9 + float(i) * 23.1;
    // From its ends most of all, where the edge comes down.
    float side = hash2(vec2(seed, 2.3)) * 2.0 - 1.0;
    vec2 from = vec2(0.0, chord * sign(side) * (1.0 - 0.6 * side * side * step(4.5, float(i))));
    float angle = (hash2(vec2(seed, 7.9)) - 0.5) * 2.3 + sign(from.y) * 0.5;
    vec2 to = vec2(-cos(angle), sin(angle));
    vec2 way = p - from;
    float along = dot(way, to);
    float reach = metre * (0.5 + 1.5 * hash2(vec2(seed, 4.7)));
    float bent = (noise2(vec2(along / (0.13 * metre), seed)) - 0.5) * 0.34;
    bent += (noise2(vec2(along / (0.045 * metre), seed + 9.0)) - 0.5) * 0.1;
    float across = dot(way, vec2(-to.y, to.x)) + bent * min(along, 0.7 * metre);
    float shown = step(0.0, along) * smoothstep(reach, 0.2 * reach, along) * (1.0 - fract(beat));
    bolts += (exp(-abs(across) / 1.3) + 0.22 * exp(-abs(across) / 7.0)) * shown;
  }
  return bolts;
}

vec3 getContact(vec2 p, vec3 ray) {
  float metre = uRoad.z;
  if (uSlice.z <= 0.0 || uSlice.w <= 0.0) {
    return vec3(0.0);
  }
  vec3 light = vec3(0.0);
  // The rim, mirrored: softer the further from its foot, and more so seen
  // from a low angle.
  float far = -p.x / (abs(ray.x) < 1e-4 ? 1e-4 : ray.x);
  vec2 hit = vec2(p.y + ray.y * far, -ray.z * far);
  // Far up or off to a side there is no tear, and no telling numbers apart.
  if (far > 0.0 && hit.y < 9.0 * metre && abs(hit.x) < 6.0 * metre) {
    float off = abs(getTear(hit)) * min(uSlice.x, 900.0);
    float gloss = 0.16 + 0.6 * pow(1.0 - min(abs(ray.z), 1.0), 3.0);
    gloss *= smoothstep(9.0, 5.0, hit.y / metre) * smoothstep(6.0, 1.5, abs(hit.x) / metre);
    light += getRim(off, 5.0 + 0.09 * far) * gloss * exp(-hit.y / (2.6 * metre));
  }
  float chord = getChord();
  float past = max(abs(p.y) - chord, 0.0);
  if (max(abs(p.x), past) < 2.4 * metre) {
    // The line itself, eaten unevenly into the ground.
    float eaten = (noise2(vec2(p.y / (0.2 * metre), floor(uTime * 16.0))) - 0.5) * 0.2;
    eaten += (noise2(vec2(p.y / (0.06 * metre), uTime * 9.0)) - 0.5) * 0.07;
    float off = length(vec2(p.x + (0.04 + eaten * eaten * 6.0) * metre, past));
    float alive = 0.55 + 0.45 * noise2(vec2(p.y / (0.35 * metre), uTime * 13.0));
    light += (getRim(off, 2.2) + ELECTRIC * exp(-off / (0.3 * metre)) * 0.5) * alive;
    float crawl = getCrawl(p, chord, metre);
    light += mix(ELECTRIC, vec3(1.0), min(crawl, 1.0)) * crawl * 0.9;
  }
  return light * uSlice.w;
}
