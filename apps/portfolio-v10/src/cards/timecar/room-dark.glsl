// The room's lamps going down round the car: how dark it is `at` px from the
// car's middle, sparing it a pool. `room` is the dark far off, the pool's
// share and where along the car it lies. The pool has no edge to be seen.
// The desk is dimmed by it, and the car itself while it stands over that, so
// that the car can go over or under the desk's dark without a change.
float getRoomDark(vec2 at, vec3 room) {
  vec2 pool = at - vec2(room.z, 0.0);
  float out_ = 1.0 - pow(1.0 + dot(pool, pool) / 52000.0, -1.4);
  return room.x * mix(1.0 - room.y, 1.0, out_);
}
