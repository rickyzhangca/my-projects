"""Shades the toy time machine's mesh: its wide occlusion, per vertex.

  blender --background --factory-startup --python tools/timecar_shade.py -- \
    <delorean-mesh.bin> <out.bin>

A thinned panel has few vertices, and a straight blend between them smeared
the shade under the sills and along the wings. So a side whose middle that
blend gets wrong is split there, the worst first, up to EXTRA triangles. The
new vertices lie on the old triangles and keep their place on the atlas, so
the car's shape and its two sheets stay as they are. Run it on a mesh as
`bake-timecar-mesh.py` packs it, which calls this itself: a mesh it has
already split would be split again.
"""

import gzip
import math
import struct
import sys

import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

MAGIC = b"CAR3"
RAYS = 96
# How far shade is cast from, and how far off the panel its rays start, metres.
REACH = 0.6
OFFSET = 0.004
# The road: what a ray down to it still brings back, and from how near.
ROAD_LIGHT = 0.35
ROAD_REACH = 0.5
# The shade a blend may be off by, the shortest side worth splitting, metres,
# and how many triangles splitting may add in all.
ERROR = 0.05
SHORTEST = 0.03
EXTRA = 3000
ROUNDS = 5
# Kinds left as they are: the wheels, which spin, and the windows.
WHEEL, GLASS = 5, 16


def delta(values):
    """Differences between neighbours, whose bytes gzip well."""
    return np.diff(values, axis=0, prepend=np.zeros_like(values[:1]))


def split_bytes(values):
    """A 16-bit stream as its low bytes, then its high ones."""
    assert np.abs(values).max() < 1 << 15, "A step needs more than 16 bits"
    raw = values.astype("<u2").view("u1").reshape(-1, 2)
    return raw[:, 0].tobytes() + raw[:, 1].tobytes()


def write_mesh(path, reach, mesh):
    """Packs whole-number streams as `car-mesh.ts` reads them."""
    position, normal, surface, uv, kind, index = mesh
    body = [struct.pack("<4sIIf", MAGIC, len(position), len(index), reach)]
    body += [split_bytes(delta(position[:, axis])) for axis in range(3)]
    body += [delta(normal[:, axis]).astype("u1").tobytes() for axis in range(3)]
    body += [delta(surface[:, k]).astype("u1").tobytes() for k in range(3)]
    body += [split_bytes(delta(uv[:, axis])) for axis in range(2)]
    body += [kind.astype("u1").tobytes(), split_bytes(delta(index))]
    raw = b"".join(body)
    packed = gzip.compress(raw, 9, mtime=0)
    with open(path, "wb") as file:
        file.write(packed)
    print("vertices", len(position), "triangles", len(index) // 3)
    print("bytes", len(raw), "gzipped", len(packed))


def read_mesh(path):
    with open(path, "rb") as file:
        raw = gzip.decompress(file.read())
    magic, count, corners, reach = struct.unpack("<4sIIf", raw[:16])
    assert magic == MAGIC, "Not the car's mesh"
    at = 16

    def take(length, wide):
        nonlocal at
        size = length * (2 if wide else 1)
        part = np.frombuffer(raw, "u1", size, at).astype("i4")
        at += size
        return part[:length] | (part[length:] << 8) if wide else part

    def stream(length, wide, signed=False):
        bits = 16 if wide else 8
        total = np.cumsum(take(length, wide), dtype="i8") & ((1 << bits) - 1)
        return np.where(total >> (bits - 1), total - (1 << bits), total) if signed else total

    position = np.stack([stream(count, True, True) for _ in range(3)], 1)
    normal = np.stack([stream(count, False, True) for _ in range(3)], 1)
    surface = np.stack([stream(count, False) for _ in range(3)], 1)
    uv = np.stack([stream(count, True) for _ in range(2)], 1)
    kind = take(count, False)
    steps = take(corners, True)
    index = np.cumsum(np.where(steps >> 15, steps - (1 << 16), steps), dtype="i8")
    return reach, (position, normal, surface, uv, kind, index)


def sphere(count):
    """Directions spread evenly over the sphere."""
    golden = math.pi * (3 - math.sqrt(5))
    heights = [1 - 2 * (i + 0.5) / count for i in range(count)]
    flat = [math.sqrt(1 - z * z) for z in heights]
    return [
        Vector((math.cos(i * golden) * r, math.sin(i * golden) * r, z))
        for i, (r, z) in enumerate(zip(flat, heights))
    ]


def make_openness(points, triangles):
    tree = BVHTree.FromPolygons(points.tolist(), triangles.tolist())
    rays = sphere(RAYS * 2)

    def openness(point, normal):
        """The share of the light that arrives, and whether it can be seen."""
        start = point + normal * OFFSET
        open_, total, seen = 0.0, 0.0, False
        for ray in rays:
            weight = ray.dot(normal)
            if weight <= 0:
                continue
            total += weight
            if ray.z < 0 and -start.z / ray.z < ROAD_REACH:
                open_ += weight * ROAD_LIGHT
                continue
            distance = tree.ray_cast(start, ray)[3]
            if distance is None or distance > REACH:
                open_ += weight
            seen = seen or (distance is None and ray.z > -0.3)
        return open_ / max(total, 1e-6), seen

    return openness


def pieces_of(a, b, c, middles):
    """A triangle cut at the middles of its sides ab, bc and ca, if they are."""
    ab, bc, ca = middles
    cut = sum(middle is not None for middle in middles)
    if cut == 0:
        return [(a, b, c)]
    if cut == 3:
        return [(a, ab, ca), (ab, b, bc), (ca, bc, c), (ab, bc, ca)]
    # Turned until ab is cut, and with two cuts until ca is not.
    while ab is None or (cut == 2 and ca is not None):
        a, b, c, ab, bc, ca = b, c, a, bc, ca, ab
    if cut == 1:
        return [(a, ab, c), (ab, b, c)]
    return [(ab, b, bc), (a, ab, bc), (a, bc, c)]


def shade(source, target):
    reach, (position, normal, surface, uv, kind, index) = read_mesh(source)
    scale = reach / 16_383
    triangles = [tuple(t) for t in index.reshape(-1, 3).tolist()]
    openness = make_openness(position * scale, index.reshape(-1, 3))
    points = [Vector(p) for p in (position * scale).tolist()]
    normals = [Vector(n).normalized() for n in normal.tolist()]
    rows = np.column_stack([uv, surface[:, 1:], kind]).tolist()
    known = {}

    def at(point, facing):
        key = (*(round(c, 5) for c in point), *(round(c, 2) for c in facing))
        if key not in known:
            known[key] = openness(point, facing)
        return known[key]

    def place(i):
        return tuple(round(c, 5) for c in points[i])

    limit = len(triangles) + EXTRA
    # A side by where it lies, so the triangles on both sides of it split.
    checked = {}
    for _ in range(ROUNDS):
        for triangle in triangles:
            if rows[triangle[0]][4] in (WHEEL, GLASS):
                continue
            for i, j in zip(triangle, (*triangle[1:], triangle[0])):
                key = (i, j) if i < j else (j, i)
                if key in checked:
                    continue
                length = (points[i] - points[j]).length
                checked[key] = 0.0
                if length <= SHORTEST:
                    continue
                ends = at(points[i], normals[i]), at(points[j], normals[j])
                facing = (normals[i] + normals[j]).normalized()
                middle = at((points[i] + points[j]) / 2, facing)
                off = abs(middle[0] - (ends[0][0] + ends[1][0]) / 2)
                if off > ERROR and (middle[1] or ends[0][1] or ends[1][1]):
                    checked[key] = off * length * length
        sides = {}
        for (i, j), cost in checked.items():
            if cost > 0:
                side = tuple(sorted((place(i), place(j))))
                sides[side] = max(sides.get(side, 0.0), cost)
        # A split side adds a triangle on each side of it.
        room = (limit - len(triangles)) // 2
        chosen = set(sorted(sides, key=sides.get, reverse=True)[: max(room, 0)])
        if not chosen:
            break
        middles = {}

        def middle_of(i, j):
            key = (i, j) if i < j else (j, i)
            if key in middles:
                return middles[key]
            if tuple(sorted((place(i), place(j)))) not in chosen:
                return None
            middles[key] = len(points)
            points.append((points[i] + points[j]) / 2)
            normals.append((normals[i] + normals[j]).normalized())
            blend = [(p + q) / 2 for p, q in zip(rows[i][:4], rows[j][:4])]
            rows.append([*blend, rows[i][4]])
            return middles[key]

        triangles = [
            piece
            for a, b, c in triangles
            for piece in pieces_of(a, b, c, (middle_of(a, b), middle_of(b, c), middle_of(c, a)))
        ]
        for key in middles:
            checked.pop(key)
        print("split", len(chosen), "sides:", len(triangles), "triangles")

    # In the order the triangles first use them, so neighbours are alike.
    index = np.array(triangles).reshape(-1)
    used, first, group = np.unique(index, return_index=True, return_inverse=True)
    order = np.argsort(first)
    rank = np.empty_like(order)
    rank[order] = np.arange(len(order))
    used = used[order]
    table = np.array(rows)[used]
    light = np.array([at(points[i], normals[i])[0] for i in used])
    write_mesh(
        target,
        reach,
        (
            np.round(np.array([points[i] for i in used]) / scale).astype("i4"),
            np.round(np.array([normals[i] for i in used]) * 127).astype("i2"),
            np.round(np.column_stack([light * 63, table[:, 2:4] / 4])).astype("i2") * 4,
            np.round(table[:, :2]).astype("i4"),
            table[:, 4].astype("i4"),
            rank[group.reshape(-1)],
        ),
    )


if __name__ == "__main__":
    shade(*sys.argv[sys.argv.index("--") + 1 :][:2])
