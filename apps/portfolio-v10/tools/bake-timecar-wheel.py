"""Bakes the toy time machine's wheel as its side shows it, for the flight.

  blender --background --factory-startup --python tools/bake-timecar-wheel.py -- \
    <unzipped model>/scene.gltf <out dir> <sheet.webp>

`bake-timecar-mesh.py` thins the wheels' insides out; this keeps their fins.
The model's own wheel (all four are one) is shot square on by Cycles. Side by
side in the sheet: its colour with ambient occlusion, and how far it faces
ahead and up. `car.glsl` turns it as far as the car has rolled.
"""

import os
import subprocess
import sys

import bpy
import numpy as np
from mathutils import Vector

ARGS = sys.argv[sys.argv.index("--") + 1 :]
SOURCE, OUT, SHEET = ARGS
WHEEL = "Wheel1A_3D_3DWheel1A"
SIZE = 256
# Blender's units per metre are the model's own, tiny; it is shot this big.
RADIUS = 1.0


def keep_wheel():
    """The front wheel on the car's left, its axle at the origin."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=SOURCE)
    best = None
    for thing in [o for o in bpy.data.objects if o.type == "MESH" and o.data.materials]:
        if WHEEL not in thing.data.materials[0].name:
            continue
        points = np.array([tuple(thing.matrix_world @ v.co) for v in thing.data.vertices])
        low, high = points.min(0), points.max(0)
        # The import has the nose along -y and the car's left along +x.
        if low[0] > 0 and high[1] < 0:
            best = thing, (low + high) / 2, (high[2] - low[2]) / 2
    wheel, middle, radius = best
    mesh = wheel.data.copy()
    mesh.transform(wheel.matrix_world)
    for vertex in mesh.vertices:
        vertex.co = (vertex.co - Vector(middle)) * (RADIUS / radius)
    for old in list(bpy.data.objects):
        bpy.data.objects.remove(old, do_unlink=True)
    kept = bpy.data.objects.new("Wheel", mesh)
    bpy.context.scene.collection.objects.link(kept)
    return kept


def set_look(wheel, kind):
    material = wheel.data.materials[0]
    tree = material.node_tree
    nodes, links = tree.nodes, tree.links
    output = next(n for n in nodes if n.type == "OUTPUT_MATERIAL")
    glow = nodes.new("ShaderNodeEmission")
    links.new(glow.outputs[0], output.inputs["Surface"])
    if kind == "color":
        shade = nodes.new("ShaderNodeAmbientOcclusion")
        shade.samples = 16
        shade.inputs["Distance"].default_value = 0.35 * RADIUS
        base = next(n for n in nodes if n.type == "BSDF_PRINCIPLED").inputs["Base Color"]
        if base.links:
            links.new(base.links[0].from_socket, shade.inputs["Color"])
        else:
            shade.inputs["Color"].default_value = base.default_value
        links.new(shade.outputs["Color"], glow.inputs["Color"])
        return
    normal = nodes.new("ShaderNodeNewGeometry")
    scale = nodes.new("ShaderNodeVectorMath")
    scale.operation = "MULTIPLY_ADD"
    scale.inputs[1].default_value = (0.5, 0.5, 0.5)
    scale.inputs[2].default_value = (0.5, 0.5, 0.5)
    links.new(normal.outputs["Normal"], scale.inputs[0])
    links.new(scale.outputs[0], glow.inputs["Color"])


def shoot(name):
    scene = bpy.context.scene
    path = os.path.join(OUT, f"{name}.exr")
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    image = bpy.data.images.load(path)
    return np.array(image.pixels[:], dtype=np.float32).reshape(SIZE, SIZE, 4)


def set_scene():
    scene = bpy.context.scene
    camera = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
    scene.collection.objects.link(camera)
    # From the car's left, with its nose (-y) to the picture's left.
    camera.location = (5, 0, 0)
    camera.rotation_euler = Vector((1, 0, 0)).to_track_quat("Z", "Y").to_euler()
    camera.data.type = "ORTHO"
    camera.data.ortho_scale = 2 * RADIUS
    scene.camera = camera
    scene.world = bpy.data.worlds.new("Dark")
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 64
    scene.cycles.use_denoising = False
    scene.render.film_transparent = True
    scene.render.resolution_x = scene.render.resolution_y = SIZE
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = "Raw"
    scene.render.image_settings.file_format = "OPEN_EXR"
    scene.render.image_settings.color_depth = "32"
    scene.render.image_settings.color_mode = "RGBA"


def pack(color, normal):
    cover = np.maximum(color[..., 3], 1e-3)
    shade = np.clip(color[..., :3].mean(-1) / cover, 0, 1) ** (1 / 2.2)
    # Mirrored, so the sheet has x ahead; the nose is along -y.
    ahead = 1 - normal[..., 1] / cover
    up = normal[..., 2] / cover
    parts = [np.where(color[..., 3] < 0.02, 0.1, shade)]
    parts += [np.where(color[..., 3] < 0.02, 0.5, part) for part in (ahead, up)]
    sheet = np.clip(np.concatenate([part[:, ::-1] for part in parts], axis=1), 0, 1)
    out = bpy.data.images.new("Sheet", SIZE * 3, SIZE, alpha=False)
    out.colorspace_settings.name = "Non-Color"
    rgba = np.ones((SIZE, SIZE * 3, 4), dtype=np.float32)
    rgba[:, :, :3] = sheet[:, :, None]
    out.pixels.foreach_set(rgba.ravel())
    png = os.path.join(OUT, "wheel.png")
    out.filepath_raw = png
    out.file_format = "PNG"
    out.save()
    subprocess.run(["cwebp", "-quiet", "-q", "85", "-m", "6", png, "-o", SHEET], check=True)
    print("PACKED", SHEET, os.path.getsize(SHEET))


os.makedirs(OUT, exist_ok=True)
found = keep_wheel()
set_scene()
set_look(found, "color")
shot = shoot("color")
set_look(found, "normal")
pack(shot, shoot("normal"))
