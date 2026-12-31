"""
Packs the real 3D iPad Pro (12.9-inch, 6th generation, the USDZ in
`ipad-pro-pre-2025/` under `$BAKE_SOURCES`, default ~/Downloads) into the mesh
Moss World draws and lights live. Only the iPad is kept (the Magic Keyboard is
dropped), and only what can be seen from outside: each triangle no ray leaves
is left out. Every vertex carries its part's material (`MATERIALS`, shaded in
ipad-pro.wgsl) and its ambient occlusion.

Outputs:
  src/assets/moss-world/ipad-pro.mesh  gzip: see `pack`; read by moss-ipad-mesh.ts
  src/assets/moss-world/ipad-pro.json  its counts and depth (world px)
and rewrites the iPad's geometry in floor.json to match.

Local axes are the shader's: x right, y down, z towards the viewer, the cover
glass at z = 0, in world px (0.4 mm).

Usage (~20s):
  blender -b --factory-startup --python tools/blender/ipad-pro-bake.py -- [--usdz path]
"""

import gzip
import json
import math
import os
import re
import sys
import time

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bake_common  # noqa: E402
from bake_common import opt  # noqa: E402

SOURCE_DIR = "ipad-pro-pre-2025"
REPO_ROOT = bake_common.REPO
OUT_DIR = opt("--out", bake_common.repo_path("src/assets/moss-world"))
FLOOR_JSON = bake_common.repo_path("src/assets/moss-world/floor.json")
M_PER_PX = 0.0004  # 0.40 mm / world px (matches Moss World 1:1 physical scale)
UNITS_PER_PX = 64  # position steps, 6 micrometres
NORMAL_STEPS = 2047  # octahedral normals, 12 bits a side
AO_RAYS = 128
AO_DISTANCE_M = 0.006
RAY_OFFSET_M = 0.00002
DECAL_LIFT_M = 0.00002
# Triangles are split until the shade between their corners is this close to
# the shade cast there, or their sides this short.
AO_ERROR = 0.06
AO_MIN_SIDE_M = 0.0016
AO_ROUNDS = 10
# The sheets inside the body: how deep under the cover glass, how far in from
# its sides, their corners' radius (the body's own is 13.4 mm: they must stay
# clear of its outline) and the points to a corner.
LINING_DEPTHS_M = (0.0011, 0.0055)
LINING_INSET_M = 0.0008
LINING_CORNER_M = 0.0128
LINING_STEPS = 7

# Parts of the USDZ, by its object names.
ROOT_OBJ = "aUIAxSkrLcAdaqB"
CONTACTS_OBJ = "wHsHHOTaFGImrlA"
STRIPS_OBJ = "xIOBrSKzoWmYkes"
CAMERA_OBJ = "mLVaMuEpZOxzPwm"
SCREEN_OBJ = "lINRlMVQacpcRLy"
BEZEL_FACE_OBJ = "DaWDmGLdiPSnUbV"
GLASS_OBJS = {"CsqdDbKscLBeQFE", BEZEL_FACE_OBJ}

# Material indices, as `MAT_*` in ipad-pro.wgsl.
MATERIALS = ["alu", "front", "polished", "plastic", "dark", "lens", "barrel", "camera", "lidar", "flash", "etch"]
PARTS = {
    "alu": {"advDPwlutjQnSHE"},
    # The TrueDepth sensors sit under the cover glass: show only the glass.
    "front": {SCREEN_OBJ, *GLASS_OBJS, "IRhJJSUWmRqMzGD", "mDSmmcFvtcdEoTg"},
    "polished": {"FyRaSrDeuYIkjJL", "QAWcqwRspDYoCIq", "ZvydWRzSzWuHhsj", "wHsHHOTaFGImrlA"},
    "plastic": {STRIPS_OBJ},
    "lens": {"NERAdLkeOBXBSqD", "YaFUWwcdKQqKvuV", "DLUSVhlXgeXAAJV", "tpZdvfXBAaQFfJt",
             "dBPwXkQxupTERku", "nqsFsgnVgNoWqkG", "GsfqPianiVlzFMx", "LFmDqKFdxroPsQS"},
    "barrel": {"ApfCNyUqlGrodqF"},
    "camera": {CAMERA_OBJ},
    "lidar": {"GqGYcCgmPHmzPDM"},
    "flash": {"rnlmOzcmhACYThI", "UtyuNUeAgDvRPko"},
    "etch": {"VYzTpdUYwWOxEYx"},
}
# Flush with the back: lifted off it so the depth test can tell them apart.
# The antenna strips are not: they fill slots cut through the body, and lifted
# they would leave the slot open along one side.
DECAL_OBJS = {"FyRaSrDeuYIkjJL", "wHsHHOTaFGImrlA", "VYzTpdUYwWOxEYx"}
# The lenses' cover glass, black in the USDZ: the shader adds its reflection
# to the lenses beneath instead.
DROPPED_OBJS = {"cRjFgDcqHNBHOBf", "ghOmMtovfiiDayv"}


def log(*a):
    print("[ipad-pro-bake]", *a, flush=True)


def find_usdz():
    given = opt("--usdz", None)
    if given:
        return given
    folder = bake_common.source_path(SOURCE_DIR)
    for root_dir, _, files in os.walk(folder):
        for f in sorted(files):
            if f.endswith(".usdz"):
                return os.path.join(root_dir, f)
    raise SystemExit(f"No .usdz inside {folder}")


def descendants(ob):
    out = [ob]
    for c in ob.children:
        out += descendants(c)
    return out


def import_ipad():
    """Import the USDZ, keep only the iPad and lay it flat, screen up, landscape."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.wm.usd_import(filepath=find_usdz())
    root = bpy.data.objects[ROOT_OBJ]
    bpy.context.view_layer.update()
    mw = root.matrix_world.copy()
    keep = set(descendants(root))
    for ob in list(bpy.data.objects):
        if ob not in keep:
            bpy.data.objects.remove(ob, do_unlink=True)
    root.parent = None
    root.matrix_world = mw
    bpy.context.view_layer.update()

    screen = bpy.data.objects[SCREEN_OBJ]
    smw = screen.matrix_world
    pts = [smw @ v.co for v in screen.data.vertices]
    centre = sum(pts, Vector()) / len(pts)
    normal = (smw.to_3x3().inverted_safe().transposed() @ screen.data.polygons[0].normal).normalized()
    pa = np.array([[p.x, p.y, p.z] for p in pts]) - np.array(centre)
    _, _, vt = np.linalg.svd(pa, full_matrices=False)
    right = Vector(vt[0]).normalized()
    right = (right - normal * right.dot(normal)).normalized()
    up = normal.cross(right).normalized()
    src = Matrix(((right.x, up.x, normal.x), (right.y, up.y, normal.y), (right.z, up.z, normal.z)))
    root.matrix_world = src.transposed().to_4x4() @ Matrix.Translation(-centre) @ root.matrix_world
    bpy.context.view_layer.update()

    meshes = [o for o in descendants(root) if o.type == "MESH"]
    zs = [(o.matrix_world @ v.co).z for o in meshes for v in o.data.vertices]
    if abs(max(zs)) > abs(min(zs)):
        root.matrix_world = Matrix.Rotation(math.pi, 4, "X") @ root.matrix_world
        bpy.context.view_layer.update()
    if half_extent(screen)[1] > half_extent(screen)[0]:
        root.matrix_world = Matrix.Rotation(math.pi / 2, 4, "Z") @ root.matrix_world
        bpy.context.view_layer.update()

    # Centre on the aluminium body.
    alu = bpy.data.objects["advDPwlutjQnSHE"]
    apts = [alu.matrix_world @ v.co for v in alu.data.vertices]
    cx = 0.5 * (min(p.x for p in apts) + max(p.x for p in apts))
    cy = 0.5 * (min(p.y for p in apts) + max(p.y for p in apts))
    root.matrix_world = Matrix.Translation((-cx, -cy, 0.0)) @ root.matrix_world
    bpy.context.view_layer.update()
    # The corner with the power and volume buttons goes top left, as people
    # hold it: the cameras stand behind that corner, the port is on the right.
    if points([bpy.data.objects[CAMERA_OBJ]])[0].x > 0:
        root.matrix_world = Matrix.Rotation(math.pi, 4, "Z") @ root.matrix_world
        bpy.context.view_layer.update()
    return meshes


def points(objs):
    return [o.matrix_world @ v.co for o in objs for v in o.data.vertices]


def half_extent(ob_or_pts):
    pts = points([ob_or_pts]) if hasattr(ob_or_pts, "data") else ob_or_pts
    return (
        0.5 * (max(p.x for p in pts) - min(p.x for p in pts)),
        0.5 * (max(p.y for p in pts) - min(p.y for p in pts)),
    )


def corner_radius(pts, hw, hh):
    """A rounded rectangle's corner radius from its outline: the curve passes
    r * (sqrt 2 - 1) from the box's corner. Averaged over the four corners."""
    cx = 0.5 * (max(p.x for p in pts) + min(p.x for p in pts))
    cy = 0.5 * (max(p.y for p in pts) + min(p.y for p in pts))
    radii = []
    for sx in (-1, 1):
        for sy in (-1, 1):
            d = min(math.hypot(p.x - cx - sx * hw, p.y - cy - sy * hh) for p in pts)
            radii.append(d / (math.sqrt(2.0) - 1.0))
    return sum(radii) / len(radii)


def close_bezel_pinhole(bezel):
    """Continue the flat cover glass across the USDZ's chamfered pinhole."""
    center = Vector((-0.13532, 0.00659))  # metres, after import_ipad lays the iPad flat
    world = bezel.matrix_world
    bm = bmesh.new()
    try:
        bm.from_mesh(bezel.data)
        rim = [
            edge
            for edge in bm.edges
            if edge.is_boundary
            and all(((world @ vert.co).xy - center).length < 0.0006 for vert in edge.verts)
        ]
        if len(rim) != 24 or len(bmesh.ops.holes_fill(bm, edges=rim)["faces"]) != 1:
            raise RuntimeError("Could not fill the iPad bezel's 24-edge pinhole")
        bm.to_mesh(bezel.data)
    finally:
        bm.free()


def is_contact_ring(ob, points_):
    """The insulating rings round the back's three contacts, part of the
    antenna strips' mesh: in the body's colour, or they outline the contacts."""
    contacts = points([bpy.data.objects[CONTACTS_OBJ]])
    low = [min(p[i] for p in contacts) - 0.0006 for i in range(2)]
    high = [max(p[i] for p in contacts) + 0.0006 for i in range(2)]
    return ob.name == STRIPS_OBJ and all(low[i] < p[i] < high[i] for p in points_ for i in range(2))


def material_of(name):
    for index, material in enumerate(MATERIALS):
        if name in PARTS.get(material, ()):
            return index
    return MATERIALS.index("dark")


def collect(meshes):
    """Every triangle's corners: positions and normals (metres, Blender's
    axes), its material, and whether it lies flush on the back."""
    positions, normals, materials, flush = [], [], [], []
    for ob in meshes:
        if ob.name in DROPPED_OBJS:
            continue
        mesh, world = ob.data, ob.matrix_world
        for polygon in mesh.polygons:
            polygon.use_smooth = True
        mesh.calc_loop_triangles()
        turn = world.to_3x3().inverted_safe().transposed()
        is_front = ob.name in PARTS["front"]
        lift = Vector((0, 0, -DECAL_LIFT_M if ob.name in DECAL_OBJS else 0))
        points_ = [world @ v.co + lift for v in mesh.vertices]
        corner_normals = [(turn @ n.vector).normalized() for n in mesh.corner_normals]
        for tri in mesh.loop_triangles:
            p = [points_[i] for i in tri.vertices]
            face = (p[1] - p[0]).cross(p[2] - p[0])
            if face.length < 1e-14:
                continue
            face.normalize()
            n = [corner_normals[i] for i in tri.loops]
            if face.dot(n[0] + n[1] + n[2]) < 0:
                p, n = [p[0], p[2], p[1]], [n[0], n[2], n[1]]
            if is_front and face.z ** 2 > 0.98:
                n = [Vector((0, 0, math.copysign(1, n[0].z)))] * 3
            positions.append(p)
            normals.append(n)
            ring = is_contact_ring(ob, p) if ob.name == STRIPS_OBJ else False
            materials.append(MATERIALS.index("alu") if ring else material_of(ob.name))
            flush.append(ob.name in DECAL_OBJS or ring)
    return positions, normals, materials, flush


def hemisphere(count):
    """Cosine-weighted directions about +Z, evenly spread."""
    golden = math.pi * (3 - math.sqrt(5))
    out = []
    for i in range(count):
        r = math.sqrt((i + 0.5) / count)
        out.append(Vector((r * math.cos(i * golden), r * math.sin(i * golden), math.sqrt(1 - r * r))))
    return out


def is_plate(material, normals):
    """The cover glasses' flat faces: a few long triangles, which would smear
    the shade of whatever stands at their corners across the glass."""
    glass = (MATERIALS.index("front"), MATERIALS.index("camera"))
    return material in glass and all(abs(n.z) > 0.98 for n in normals)


def split(cut):
    """A triangle's corners (0-2) and the middles of its cut sides (3-5, side i
    running from corner i to the next) as smaller triangles."""
    if len(cut) == 3:
        return [(0, 3, 5), (3, 1, 4), (5, 4, 2), (3, 4, 5)]
    if len(cut) == 1:
        a, b, c = cut[0], (cut[0] + 1) % 3, (cut[0] + 2) % 3
        return [(a, 3 + a, c), (3 + a, b, c)]
    a = next(i for i in range(3) if i not in cut)
    b, c = (a + 1) % 3, (a + 2) % 3
    return [(3 + b, c, 3 + c), (a, b, 3 + b), (a, 3 + b, 3 + c)]


def refine(positions, normals, materials, openness):
    """Split the triangles whose shade a straight blend of their corners gets
    wrong. Both sides of an edge split it at one point, so no crack opens."""
    bright = {MATERIALS.index(name) for name in ("alu", "plastic", "polished")}
    for _ in range(AO_ROUNDS):
        cuts = set()
        key = lambda p, q: tuple(sorted((tuple(round(c, 7) for c in p), tuple(round(c, 7) for c in q))))  # noqa: E731
        for p, n, material in zip(positions, normals, materials):
            if material not in bright:
                continue
            sides = [(p[(i + 1) % 3] - p[i]).length for i in range(3)]
            if max(sides) <= AO_MIN_SIDE_M:
                continue
            middle, is_seen = openness((p[0] + p[1] + p[2]) / 3, (n[0] + n[1] + n[2]).normalized())
            known_corners = [openness(p[i], n[i]) for i in range(3)]
            if not is_seen and not any(c[1] for c in known_corners):
                continue
            corners = [c[0] for c in known_corners]
            for i in range(3):
                j = (i + 1) % 3
                shade = openness((p[i] + p[j]) / 2, (n[i] + n[j]).normalized())[0]
                if sides[i] > AO_MIN_SIDE_M and abs(shade - (corners[i] + corners[j]) / 2) > AO_ERROR:
                    cuts.add(key(p[i], p[j]))
            longest = max(range(3), key=lambda i: sides[i])
            if abs(middle - sum(corners) / 3) > AO_ERROR:
                cuts.add(key(p[longest], p[(longest + 1) % 3]))
        if not cuts:
            break
        out = ([], [], [])
        for p, n, material in zip(positions, normals, materials):
            cut = [i for i in range(3) if key(p[i], p[(i + 1) % 3]) in cuts]
            if not cut:
                pieces = [(0, 1, 2)]
            else:
                p = [*p, *((p[i] + p[(i + 1) % 3]) / 2 for i in range(3))]
                n = [*n, *((n[i] + n[(i + 1) % 3]).normalized() for i in range(3))]
                pieces = split(cut)
            for piece in pieces:
                out[0].append([p[i] for i in piece])
                out[1].append([n[i] for i in piece])
                out[2].append(material)
        positions, normals, materials = out
        log(f"split {len(cuts)} sides: {len(positions)} triangles")
    return positions, normals, materials


def bake_openness(positions, normals, materials, flush):
    """The triangles, split where their shade needs it, each corner's ambient
    occlusion, and which triangles are ever seen."""
    # What lies flush on the back shades nothing.
    flat = [p for tri, is_flush in zip(positions, flush) if not is_flush for p in tri]
    tree = BVHTree.FromPolygons(flat, [(i, i + 1, i + 2) for i in range(0, len(flat), 3)])
    rays = hemisphere(AO_RAYS)
    known = {}

    def openness(point, normal):
        key = (*(round(c, 7) for c in point), *(round(c, 3) for c in normal))
        if key not in known:
            turn = normal.to_track_quat("Z", "Y")
            start = point + normal * RAY_OFFSET_M
            near, free = 0.0, False
            for ray in rays:
                distance = tree.ray_cast(start, turn @ ray)[3]
                if distance is None:
                    near += 1
                    free = True
                else:
                    near += min(1.0, distance / AO_DISTANCE_M) ** 2
            known[key] = (near / len(rays), free)
        return known[key]

    positions, normals, materials = refine(positions, normals, materials, openness)
    occlusion, seen = [], []
    for p, n, material in zip(positions, normals, materials):
        corners = [openness(p[i], n[i]) for i in range(3)]
        middle = openness((p[0] + p[1] + p[2]) / 3, (n[0] + n[1] + n[2]).normalized())
        occlusion.append([1.0] * 3 if is_plate(material, n) else [c[0] for c in corners])
        seen.append(middle[1] or any(c[1] for c in corners))
    return positions, normals, materials, occlusion, seen


def octahedral(n):
    x, y, z = n
    total = abs(x) + abs(y) + abs(z)
    u, v = x / total, y / total
    if z < 0:
        u, v = (1 - abs(v)) * math.copysign(1, u), (1 - abs(u)) * math.copysign(1, v)
    return round(u * NORMAL_STEPS), round(v * NORMAL_STEPS)


def lining(half, glass_z):
    """Two sheets inside the body, one behind each face: between the parts are
    hairline gaps, and the sky would show right through them."""
    w, h, r = half[0] - LINING_INSET_M, half[1] - LINING_INSET_M, LINING_CORNER_M
    ring = []
    for k in range(4 * LINING_STEPS):
        angle = math.radians((k // LINING_STEPS) * 90 + (k % LINING_STEPS) * 90 / (LINING_STEPS - 1))
        x, y = math.cos(angle), math.sin(angle)
        middle = math.radians((k // LINING_STEPS) * 90 + 45)
        ring.append((math.copysign(w - r, math.cos(middle)) + r * x, math.copysign(h - r, math.sin(middle)) + r * y))
    positions, normals = [], []
    for depth, side in zip(LINING_DEPTHS_M, (1, -1)):
        corners = [Vector((x, y, glass_z - depth)) for x, y in ring]
        for i in range(1, len(corners) - 1):
            tri = [corners[0], corners[i], corners[i + 1]]
            positions.append(tri if side > 0 else [tri[0], tri[2], tri[1]])
            normals.append([Vector((0, 0, side))] * 3)
    return positions, normals


def pack(positions, normals, materials, occlusion, seen, glass_z):
    """Little-endian u32 vertex and index counts, then the values as 16-bit
    differences from the one before (zigzag; low bytes, then high bytes): the
    vertices' x, y, z (1/64 px), material * 256 + occlusion, normal u, v, then
    the indices."""
    vertices, order, indices = {}, [], []
    for p, n, material, ao, keep in zip(positions, normals, materials, occlusion, seen):
        if not keep:
            continue
        # Mirroring y turns the winding round.
        for i in (0, 2, 1):
            at = [p[i].x, -p[i].y, p[i].z - glass_z]
            if material == MATERIALS.index("front") and n[i].z > 0.99:
                at[2] = 0.0
            vertex = (
                *(round(c / M_PER_PX * UNITS_PER_PX) for c in at),
                material * 256 + round(ao[i] * 255),
                *octahedral((n[i].x, -n[i].y, n[i].z)),
            )
            if vertex not in vertices:
                vertices[vertex] = len(order)
                order.append(vertex)
            indices.append(vertices[vertex])
    if len(order) > 65535:
        raise RuntimeError(f"{len(order)} vertices do not fit 16-bit indices")
    data = b"".join(np.array([n], "<u4").tobytes() for n in (len(order), len(indices)))
    for column in [*np.array(order, np.int64).T, np.array(indices, np.int64)]:
        delta = np.diff(column, prepend=0)
        delta = (delta + 32768) % 65536 - 32768
        zigzag = np.where(delta < 0, -2 * delta - 1, 2 * delta).astype("<u2")
        data += (zigzag & 255).astype("u1").tobytes() + (zigzag >> 8).astype("u1").tobytes()
    return gzip.compress(data, 9, mtime=0), np.array(order), len(indices) // 3


def patch_floor(geometry):
    """Write the measured rects into floor.json's iPad, keeping its formatting."""
    with open(FLOOR_JSON) as f:
        text = f.read()
    for key, value in geometry.items():
        if isinstance(value, list):
            pattern = rf'("{key}": \[\s*)[-\d.]+(,\s*)[-\d.]+'
            repl = rf"\g<1>{value[0]}\g<2>{value[1]}"
        else:
            pattern = rf'("{key}": )[-\d.]+'
            repl = rf"\g<1>{value}"
        text, count = re.subn(pattern, repl, text, count=1)
        if count != 1:
            raise RuntimeError(f"floor.json has no {key}")
    with open(FLOOR_JSON, "w") as f:
        f.write(text)
    log("updated", os.path.relpath(FLOOR_JSON, REPO_ROOT))


def main():
    start = time.time()
    meshes = import_ipad()
    close_bezel_pinhole(bpy.data.objects[BEZEL_FACE_OBJ])
    screen_pts = points([bpy.data.objects[SCREEN_OBJ]])
    glass_pts = points([bpy.data.objects[n] for n in GLASS_OBJS])
    body_pts = points([bpy.data.objects["advDPwlutjQnSHE"]])
    scr_hw, scr_hh = half_extent(screen_pts)
    glass_hw, glass_hh = half_extent(glass_pts)
    px = lambda m: round(m / M_PER_PX, 2)  # noqa: E731
    geometry = {
        "screenHalf": [px(scr_hw), px(scr_hh)],
        "glassHalf": [px(glass_hw), px(glass_hh)],
        "bodyHalf": [px(v) for v in half_extent(body_pts)],
        "screenCornerPx": round(px(corner_radius(screen_pts, scr_hw, scr_hh)), 1),
        "glassCornerPx": round(px(corner_radius(glass_pts, glass_hw, glass_hh)), 1),
    }
    log("measured (world px):", geometry)

    positions, normals, materials, flush = collect(meshes)
    log(f"{len(positions)} triangles; casting rays")
    positions, normals, materials, occlusion, seen = bake_openness(positions, normals, materials, flush)
    glass_z = max(p.z for p in points([bpy.data.objects[BEZEL_FACE_OBJ]]))
    lined, facing = lining(half_extent(body_pts), glass_z)
    positions += lined
    normals += facing
    # The back one passes for the antenna strips, whose seams it stands behind.
    behind = [n[0].z < 0 for n in facing]
    materials += [MATERIALS.index("plastic" if back else "dark") for back in behind]
    occlusion += [[1.0 if back else 0.0] * 3 for back in behind]
    seen += [True] * len(lined)
    data, vertices, triangles = pack(positions, normals, materials, occlusion, seen, glass_z)
    mesh = os.path.join(OUT_DIR, "ipad-pro.mesh")
    with open(mesh, "wb") as f:
        f.write(data)
    meta = {
        "vertices": len(vertices),
        "triangles": triangles,
        "bodyDepth": round(float(-vertices[(vertices[:, 3] // 256) == MATERIALS.index("polished")][:, 2].min()) / UNITS_PER_PX, 2),
        "depth": round(float(-vertices[:, 2].min()) / UNITS_PER_PX, 2),
    }
    with open(os.path.join(OUT_DIR, "ipad-pro.json"), "w") as f:
        json.dump(meta, f, indent=2)
        f.write("\n")
    log(meta, f"{len(data) / 1024:.0f} KB in {time.time() - start:.0f}s")
    if "--out" not in bake_common.ARGS:
        patch_floor(geometry)
        bake_common.write_manifests(__file__)


if __name__ == "__main__":
    main()
