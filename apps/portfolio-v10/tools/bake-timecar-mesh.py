"""Bakes the toy time machine's 3D stand-in for the flight into the dark room.

  blender --background --factory-startup --python tools/bake-timecar-mesh.py -- \
    <unzipped model>/scene.gltf <out dir> [--draft]

The Sketchfab glTF behind `delorean.webp` (see tools/render-timecar.ts) is cut
down to one mesh, `delorean-mesh.bin`. What that loses is baked, part by part,
from the model as it was onto one atlas: its colour, with the shade in its
narrow gaps (`delorean-color.webp`), and which way it faces, in the car's own
frame (`delorean-facing.webp`). Per vertex stay the metalness, roughness, what
glows and the wide occlusion. The windows come last, to be drawn over the cabin
behind them. The mesh is gzipped; `car-mesh.ts` reads it.
"""

import array
import gzip
import math
import os
import struct
import subprocess
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix

ARGS = sys.argv[sys.argv.index("--") + 1 :]
SOURCE, OUT = ARGS[0], os.path.abspath(ARGS[1])
DRAFT = "--draft" in ARGS
PREFIX = "TimeBTTF_TimeMachine1_1985"
# How much of each material's triangles to keep; the rest keep OTHER.
KEEP = {
    "EngineA": 0.075,
    "Coloured": 0.085,
    "GrilleNoAlpha9A": 0.07,
    "Grille1ADetails": 0.12,
    "InteriorA": 0.1,
    "LightA": 0.25,
    "Paint": 0.42,
    "paint_2": 0.35,
    "TexturedA": 0.3,
    "_CallipersCalliperA_Zone": 0.05,
}
OTHER = 0.5
# A wheel is seen by its outline, so its tyre stays as it is and only what
# lies inside is thinned: from each share of its radius outwards, how much.
WHEEL = "_Wheel1A_3D_3DWheel1A"
WHEEL_KEEP = ((0.7, 1.0), (0.5, 0.2), (0.0, 0.08))
# Edges sharper than this stay creased, radians.
CREASE = 0.6
# Overlays that repeat other geometry.
DROP = ("map2", "Base_Material1")
GLASS = "Window"
GLOW = {"none": 0, "tail": 1, "head": 2, "coil": 3, "amber": 4, "wheel": 5}
AO_SAMPLES = 64
# The car's length, metres: the model has a unit of its own.
LENGTH = 4.216
# The atlas' side, and how much more of it than its size a part gets.
ATLAS = 1024 if DRAFT else 2048
SHARE = {
    "InteriorA": 0.45,
    "_CallipersCalliperA_Zone": 0.3,
    "_Wheel1A_3D_3DWheel1A": 0.45,
    "Window": 0.12,
    "EngineA": 1.15,
    "Coloured": 1.3,
    "BadgeA": 2.0,
    "TexturedA": 1.5,
    "Textured2A": 1.6,
}
# How far off the thinned part the model's own may lie, metres.
REACH = 0.03
# How far the shade in the gaps looks.
GAP = 0.07


def short(name):
    return name.replace(PREFIX, "").replace("_Material1", "")


def import_model():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=SOURCE)
    parts = []
    models = {}
    for source in [o for o in bpy.data.objects if o.type == "MESH"]:
        if not source.data.materials:
            continue
        material = source.data.materials[0]
        if any(word in material.name for word in DROP):
            continue
        graph = bpy.context.evaluated_depsgraph_get()
        mesh = bpy.data.meshes.new_from_object(source.evaluated_get(graph))
        mesh.transform(source.matrix_world)
        part = bpy.data.objects.new(short(material.name), mesh)
        part["material"] = material.name
        parts.append(part)
        models[part.name] = bpy.data.objects.new("model " + part.name, mesh.copy())
    for old in [o for o in bpy.data.objects if o not in parts and o not in models.values()]:
        bpy.data.objects.remove(old)
    ends = [v.co.y for part in parts for v in part.data.vertices]
    metres = Matrix.Scale(LENGTH / (max(ends) - min(ends)), 4)
    for thing in [*parts, *models.values()]:
        thing.data.transform(metres)
        bpy.context.scene.collection.objects.link(thing)
    return sorted(parts, key=lambda part: short(part["material"]) == GLASS), models


def thin(part, ratio, group=None):
    modifier = part.modifiers.new("decimate", "DECIMATE")
    modifier.ratio = ratio
    if group:
        modifier.vertex_group = group.name
    bpy.context.view_layer.objects.active = part
    bpy.ops.object.modifier_apply(modifier=modifier.name)


def thin_wheel(part):
    """Ring by ring, each by its own share; the axle runs along x."""
    outside = 2.0
    for inside, keep in WHEEL_KEEP:
        mesh = part.data
        points = np.array([tuple(vertex.co) for vertex in mesh.vertices])
        middle = (points.min(0) + points.max(0)) / 2
        away = np.hypot(points[:, 1] - middle[1], points[:, 2] - middle[2])
        away /= np.ptp(points[:, 2]) / 2
        ring = (away >= inside) & (away < outside)
        outside = inside
        if keep == 1:
            continue
        faces = sum(all(ring[i] for i in face.vertices) for face in mesh.polygons)
        group = part.vertex_groups.new(name="ring")
        group.add([int(i) for i in np.flatnonzero(ring)], 1.0, "REPLACE")
        thin(part, 1 - faces * (1 - keep) / len(mesh.polygons), group)
        part.vertex_groups.remove(part.vertex_groups["ring"])


def decimate(part):
    """Welds the seams the export split, then thins the triangles out."""
    mesh = part.data
    edit = bmesh.new()
    edit.from_mesh(mesh)
    bmesh.ops.remove_doubles(edit, verts=edit.verts, dist=2e-4)
    edit.to_mesh(mesh)
    edit.free()
    name = short(part["material"])
    if name == WHEEL:
        thin_wheel(part)
    else:
        thin(part, KEEP.get(name, OTHER))
    mesh = part.data
    if mesh.attributes.get("custom_normal"):
        mesh.attributes.remove(mesh.attributes["custom_normal"])
    mesh.shade_smooth()
    mesh.set_sharp_from_angle(angle=CREASE)


def get_principled(material):
    for node in material.node_tree.nodes:
        if node.type == "BSDF_PRINCIPLED":
            return node
    return None


def find_image(socket):
    stack = [link.from_node for link in socket.links]
    while stack:
        node = stack.pop()
        if node.type == "TEX_IMAGE":
            return node.image
        stack += [link.from_node for i in node.inputs for link in i.links]
    return None


PIXELS = {}


def sample(image, uv):
    if image.name not in PIXELS:
        flat = array.array("f", [0.0]) * (image.size[0] * image.size[1] * 4)
        image.pixels.foreach_get(flat)
        PIXELS[image.name] = np.frombuffer(flat, "f4").reshape(
            image.size[1], image.size[0], 4
        )
    pixels = PIXELS[image.name]
    height, width = pixels.shape[:2]
    x = (np.mod(uv[:, 0], 1) * width).astype(int) % width
    y = (np.mod(uv[:, 1], 1) * height).astype(int) % height
    return pixels[y, x, :3]


def read_surface(part, uv):
    """Colour (sRGB), metalness, roughness, glow and glass, per corner."""
    name = short(part["material"])
    material = bpy.data.materials[part["material"]]
    node = get_principled(material)
    count = len(uv)
    base = node.inputs["Base Color"]
    image = find_image(base)
    if image:
        color = sample(image, uv).copy()
    else:
        linear = np.array(base.default_value[:3])
        color = np.tile(np.clip(linear, 0, 1) ** (1 / 2.2), (count, 1))
    metal = 0.0 if node.inputs["Metallic"].links else node.inputs["Metallic"].default_value
    rough = 0.5 if node.inputs["Roughness"].links else node.inputs["Roughness"].default_value
    glow = np.zeros(count, "u1")
    glass = 0
    if name == "Paint":
        color, metal, rough = np.full((count, 3), 0.775), 1.0, 0.36
    elif name == "InteriorA":
        metal, rough = 0.0, 0.65
    elif name == GLASS:
        color, metal, rough, glass = np.full((count, 3), 0.05), 0.0, 0.06, 1
    elif name == "light_glass":
        color, glow[:] = np.full((count, 3), 0.8), GLOW["head"]
    elif name == "red_glas":
        color, glow[:] = np.tile([0.7, 0.02, 0.02], (count, 1)), GLOW["tail"]
    elif name == "orange_glass":
        color, glow[:] = np.tile([0.8, 0.35, 0.03], (count, 1)), GLOW["amber"]
    elif name == "Coloured":
        cyan = (color[:, 2] > color[:, 0] + 0.15) & (color[:, 1] > color[:, 0])
        glow[cyan] = GLOW["coil"]
    elif name == WHEEL:
        # The model has its tyres as shiny as their rims.
        rubber = color.mean(1) < 0.4
        metal, rough = np.where(rubber, 0.0, metal), np.where(rubber, 0.85, rough)
        glow[:] = GLOW["wheel"]
    return color, metal, rough, glow, glass


def bake_ao(parts):
    """Ambient occlusion per vertex, by rays against the whole car."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree

    vertices, polygons = [], []
    for part in parts:
        offset = len(vertices)
        vertices += [v.co.copy() for v in part.data.vertices]
        polygons += [[offset + i for i in p.vertices] for p in part.data.polygons]
    tree = BVHTree.FromPolygons(vertices, polygons)
    rng = np.random.default_rng(7)
    raw = rng.normal(size=(AO_SAMPLES, 3))
    directions = [Vector(d / np.linalg.norm(d)) for d in raw]
    floor = min(v.z for v in vertices)
    result = []
    for part in parts:
        shade = np.zeros(len(part.data.vertices))
        for vertex in part.data.vertices:
            origin = vertex.co + vertex.normal * 0.004
            open_, total = 0.0, 0.0
            for direction in directions:
                weight = direction.dot(vertex.normal)
                if weight < 0:
                    direction, weight = -direction, -weight
                total += weight
                if direction.z < 0 and (floor - origin.z) / direction.z < 0.5:
                    open_ += weight * 0.35
                    continue
                if tree.ray_cast(origin, direction, 0.6)[0] is None:
                    open_ += weight
            shade[vertex.index] = open_ / max(total, 1e-6)
        result.append(shade)
    return result


def collect(parts, shades):
    rows = []
    for part, shade in zip(parts, shades):
        mesh = part.data
        mesh.calc_loop_triangles()
        corners = np.empty(len(mesh.loop_triangles) * 3, "i4")
        mesh.loop_triangles.foreach_get("loops", corners)
        loops = len(mesh.loops)
        vertex_of = np.empty(loops, "i4")
        mesh.loops.foreach_get("vertex_index", vertex_of)
        points = np.empty(len(mesh.vertices) * 3, "f4")
        mesh.vertices.foreach_get("co", points)
        points = points.reshape(-1, 3)
        normals = np.empty(loops * 3, "f4")
        mesh.corner_normals.foreach_get("vector", normals)
        normals = normals.reshape(-1, 3)
        uv = np.zeros(loops * 2, "f4")
        if mesh.uv_layers:
            mesh.uv_layers[0].uv.foreach_get("vector", uv)
        color, metal, rough, glow, glass = read_surface(part, uv.reshape(-1, 2))
        atlas = np.zeros(loops * 2, "f4")
        mesh.uv_layers["Atlas"].uv.foreach_get("vector", atlas)
        rows.append(
            {
                "uv": atlas.reshape(-1, 2)[corners],
                "vertex": vertex_of[corners] + sum(len(p.data.vertices) for p in parts[: len(rows)]),
                "position": points[vertex_of][corners],
                "normal": normals[corners],
                                "metal": np.broadcast_to(metal, loops)[corners],
                "rough": np.broadcast_to(rough, loops)[corners],
                "ao": shade[vertex_of][corners],
                "glow": glow[corners],
                "glass": np.full(len(corners), glass, "u1"),
            }
        )
    return {key: np.concatenate([row[key] for row in rows]) for key in rows[0]}


def average(values, group, count):
    """Each group's mean, so a vertex's corners share one colour."""
    total = np.zeros((count, values.shape[1]))
    np.add.at(total, group, values)
    return total / np.bincount(group, minlength=count)[:, None]


def delta(values):
    """Differences between neighbours, whose bytes gzip well."""
    return np.diff(values, axis=0, prepend=np.zeros_like(values[:1]))


def split(values):
    """A 16-bit stream as its low bytes, then its high ones."""
    assert np.abs(values).max() < 1 << 15, "A step needs more than 16 bits"
    raw = values.astype("<u2").view("u1").reshape(-1, 2)
    return raw[:, 0].tobytes() + raw[:, 1].tobytes()


def pack(data):
    # The car's frame: x ahead, y to its left, z up; wheels on z = 0, centred.
    # Blender's import has the nose along -y.
    p, n = data["position"], data["normal"]
    position = np.stack([-p[:, 1], p[:, 0], p[:, 2]], 1)
    normal = np.stack([-n[:, 1], n[:, 0], n[:, 2]], 1)
    low, high = position.min(0), position.max(0)
    position -= [(low[0] + high[0]) / 2, (low[1] + high[1]) / 2, low[2]]
    reach = float(np.abs(position).max())
    normal = np.round(np.clip(normal, -1, 1) * 127).astype("i2")
    uv = np.round(data["uv"] * 8191).astype("i4")
    keys = np.column_stack([data["vertex"], normal, uv])
    _, first, group = np.unique(keys, axis=0, return_index=True, return_inverse=True)
    group = group.reshape(-1)
    # In the order the triangles first use them, so neighbours are alike.
    order = np.argsort(first)
    rank = np.empty_like(order)
    rank[order] = np.arange(len(order))
    index = rank[group]
    first = first[order]
    count = len(first)
    surface = np.column_stack(
        [data["ao"], data["metal"], data["rough"]]
    )
    surface = average(np.clip(surface, 0, 1), index, count)
    surface = np.round(surface * 63).astype("i2") * 4
    kind = data["glow"][first] | (data["glass"][first] << 4)
    header = struct.pack("<4sIIf", b"CAR3", count, len(index), reach)
    body = [header]
    body += [
        split(delta(np.round(position[first, axis] / reach * 16383).astype("i4")))
        for axis in range(3)
    ]
    body += [delta(normal[first, axis]).astype("u1").tobytes() for axis in range(3)]
    body += [delta(surface[:, k]).astype("u1").tobytes() for k in range(3)]
    body += [split(delta(uv[first, axis])) for axis in range(2)]
    body.append(kind.astype("u1").tobytes())
    body.append(split(delta(index.astype("i4"))))
    raw = b"".join(body)
    packed = gzip.compress(raw, 9, mtime=0)
    with open(os.path.join(OUT, "delorean-mesh.bin"), "wb") as file:
        file.write(packed)
    print("vertices", count, "triangles", len(index) // 3, "size", high - low)
    print("bytes", len(raw), "gzipped", len(packed))


def lay_out(parts):
    """One atlas for all of them, each by its size and its share."""
    for part in bpy.data.objects:
        part.select_set(part in parts)
    for part in parts:
        layer = part.data.uv_layers.new(name="Atlas", do_init=False)
        part.data.uv_layers.active = layer
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.context.scene.tool_settings.use_uv_select_sync = False
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(75), island_margin=0)
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.average_islands_scale()
    bpy.ops.object.mode_set(mode="OBJECT")
    for part in parts:
        share = SHARE.get(short(part["material"]), 1.0)
        layer = part.data.uv_layers["Atlas"].uv
        flat = np.empty(len(layer) * 2, "f4")
        layer.foreach_get("vector", flat)
        layer.foreach_set("vector", flat * share)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.pack_islands(
        rotate=True, scale=True, margin_method="FRACTION", margin=1.6 / ATLAS, shape_method="AABB" if DRAFT else "CONCAVE"
    )
    bpy.ops.object.mode_set(mode="OBJECT")


def show_color(model):
    """Gives the model's part its colour as light, shaded in its gaps."""
    name = short(model.data.materials[0].name)
    material = model.data.materials[0].copy()
    model.data.materials[0] = material
    nodes, links = material.node_tree.nodes, material.node_tree.links
    base = get_principled(material).inputs["Base Color"]
    output = next(n for n in nodes if n.type == "OUTPUT_MATERIAL")
    glow = nodes.new("ShaderNodeEmission")
    gap = nodes.new("ShaderNodeAmbientOcclusion")
    gap.inputs["Distance"].default_value = GAP
    gap.samples = 16
    fixed = {
        "Paint": (0.558,) * 3,
        GLASS: (0.003,) * 3,
        "light_glass": (0.6,) * 3,
        "red_glas": (0.45, 0.002, 0.002),
        "orange_glass": (0.6, 0.1, 0.002),
    }.get(name)
    if fixed:
        gap.inputs["Color"].default_value = (*fixed, 1)
    elif base.links:
        links.new(base.links[0].from_socket, gap.inputs["Color"])
    else:
        gap.inputs["Color"].default_value = base.default_value
    links.new(gap.outputs["Color"], glow.inputs["Color"])
    links.new(glow.outputs["Emission"], output.inputs["Surface"])


def bake_atlas(parts, models, kind):
    """Every part from its own model alone, so none shows on another."""
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 1 if kind == "NORMAL" else (4 if DRAFT else 12)
    image = bpy.data.images.new(kind, ATLAS, ATLAS, alpha=False, float_buffer=kind == "NORMAL")
    if kind == "NORMAL":
        image.colorspace_settings.name = "Non-Color"
        image.generated_color = (0.5, 0.5, 1, 1)
    target = bpy.data.materials.new("Target " + kind)
    target.use_nodes = True
    node = target.node_tree.nodes.new("ShaderNodeTexImage")
    node.image = image
    target.node_tree.nodes.active = node
    for part in parts:
        part.data.materials.clear()
        part.data.materials.append(target)
        part.data.uv_layers.active = part.data.uv_layers["Atlas"]
        part.hide_render = True
    for part in parts:
        for thing in bpy.data.objects:
            thing.select_set(False)
        part.hide_render = False
        part.select_set(True)
        models[part.name].select_set(True)
        bpy.context.view_layer.objects.active = part
        bpy.ops.object.bake(
            type=kind,
            use_selected_to_active=True,
            cage_extrusion=REACH / 2,
            max_ray_distance=REACH,
            normal_space="OBJECT",
            margin=3,
            use_clear=False,
        )
        part.hide_render = True
    pixels = np.empty(ATLAS * ATLAS * 4, "f4")
    image.pixels.foreach_get(pixels)
    return pixels.reshape(ATLAS, ATLAS, 4)


def write_sheet(pixels, name, quality):
    image = bpy.data.images.new(name, ATLAS, ATLAS, alpha=False)
    image.colorspace_settings.name = "Non-Color"
    image.pixels.foreach_set(pixels.astype("f4").ravel())
    png = os.path.join(bpy.app.tempdir, name + ".png")
    image.filepath_raw = png
    image.file_format = "PNG"
    image.save()
    path = os.path.join(OUT, name + ".webp")
    subprocess.run(
        ["cwebp", "-quiet", "-q", str(quality), "-sharp_yuv", "-m", "6", png, "-o", path], check=True
    )
    print(name, os.path.getsize(path))


os.makedirs(OUT, exist_ok=True)
parts, models = import_model()
for part in parts:
    before = len(part.data.polygons)
    decimate(part)
    print(short(part["material"]), before, "->", len(part.data.polygons))
lay_out(parts)
pack(collect(parts, bake_ao(parts)))
facing = bake_atlas(parts, models, "NORMAL")
# The car's own frame; see pack().
facing = np.stack([1 - facing[..., 1], facing[..., 0], facing[..., 2], facing[..., 3]], -1)
write_sheet(facing, "delorean-facing", 70)
for model in models.values():
    show_color(model)
write_sheet(bake_atlas(parts, models, "EMIT"), "delorean-color", 84)
