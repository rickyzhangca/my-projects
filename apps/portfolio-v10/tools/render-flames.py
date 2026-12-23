"""
Simulates and renders the fire the time machine leaves along its tyres' tracks:
a stretch of a burning line, seen from the side, that repeats along the road
and in time. Twice, for fire has two looks. Fed well it is full of soot, which
glows yellow and orange; as the fuel thins out it burns clean, low and blue,
in thin sheets with nothing inside. `flames.glsl` goes from one to the other
as the fuel runs dry, and colours them, so the sheet is grey.

  blender --background --factory-startup --python tools/render-flames.py -- <out dir> rich [--preview]
  blender --background --factory-startup --python tools/render-flames.py -- <out dir> lean [--preview]
  blender --background --factory-startup --python tools/render-flames.py -- <out dir> pack [<sheet>]

Mantaflow fire, rendered by Cycles as its light alone. `pack` puts both, with
cwebp, into one sheet (by default `src/assets/timecar/flames.webp`): `COLS`
frames across, the rich fire's rows over the lean one's. Its sizes must match
`flames.glsl`. What runs over at the right end is faded into the left, and the
last `BLEND` frames into the first, so it has no ends.
"""

import math
import os
import subprocess
import sys

import bpy
import numpy
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1 :]
OUT = os.path.abspath(argv[0])
KIND = argv[1]
PREVIEW = "--preview" in argv
HERE = os.path.dirname(os.path.abspath(__file__))
SHEET = os.path.join(HERE, "..", "src", "assets", "timecar", "flames.webp")
if KIND == "pack" and len(argv) > 2:
    SHEET = argv[2]
COLS = 4
ROWS = 9
LOOP = COLS * ROWS
BLEND = 9
FPS = 24
FIRST = 31
LAST = FIRST + LOOP + BLEND - 1
TILT = math.radians(12)
# The stretch that repeats and what runs over it, metres, and px a metre.
LENGTH = 3.2
OVER = 0.8
SCALE = 160
# Each fire's frame: how high it is, and how far up it the ground lies, metres.
HIGH = {"rich": 1.0, "lean": 0.5}
BASE = 0.1
DEEP = {"rich": 0.8, "lean": 0.5}
GAIN = {"rich": 2.6, "lean": 3.2}
FIRE = {
    "rich": {"burning": 1.0, "fuel": 1.15, "swirl": 0.4, "beta": 4.2, "pools": 26, "wide": (0.05, 0.13)},
    "lean": {"burning": 2.1, "fuel": 0.8, "swirl": 0.05, "beta": 2.6, "pools": 30, "wide": (0.03, 0.07)},
}


def frame_path(kind, index):
    return os.path.join(OUT, kind, f"flame-{index:04d}.png")


def load(kind, index):
    image = bpy.data.images.load(frame_path(kind, index))
    image.colorspace_settings.name = "Non-Color"
    width, height = image.size
    pixels = numpy.array(image.pixels[:], dtype=numpy.float32).reshape(height, width, 4)
    bpy.data.images.remove(image)
    return pixels[::-1, :, 0]


def ease(values):
    values = numpy.clip(values, 0, 1)
    return values * values * (3 - 2 * values)


def get_cells(kind):
    """The fire's frames, without ends along the road or in time."""
    cells = []
    for index in range(FIRST, LAST + 1):
        heat = load(kind, index)
        height, width = heat.shape
        length = round(width * LENGTH / (LENGTH + OVER))
        over = width - length
        share = ease((numpy.arange(over) + 0.5) / over)
        cell = heat[:, :length].copy()
        cell[:, :over] = heat[:, length:] * (1 - share) + cell[:, :over] * share
        # What still reaches the top thins out before its edge.
        cell *= ease((numpy.arange(height) + 0.5) / height / 0.2)[:, None]
        cells.append(cell)
    print("PEAK", kind, max(float(cell.max()) for cell in cells))
    for index in range(BLEND):
        share = index / BLEND
        cells[index] = cells[index + LOOP] * (1 - share) + cells[index] * share
    return [1 - numpy.exp(-GAIN[kind] * cell) for cell in cells[:LOOP]]


def pack():
    rows = []
    for kind in ("rich", "lean"):
        cells = get_cells(kind)
        rows += [numpy.hstack(cells[at : at + COLS]) for at in range(0, LOOP, COLS)]
    sheet = numpy.vstack(rows)
    height, width = sheet.shape
    image = bpy.data.images.new("Sheet", width, height, alpha=False)
    image.colorspace_settings.name = "Non-Color"
    rgba = numpy.ones((height, width, 4), dtype=numpy.float32)
    rgba[:, :, :3] = sheet[::-1, :, None]
    image.pixels.foreach_set(rgba.ravel())
    png = os.path.join(OUT, "sheet.png")
    image.filepath_raw = png
    image.file_format = "PNG"
    image.save()
    subprocess.run(["cwebp", "-quiet", "-q", "78", "-m", "6", png, "-o", SHEET], check=True)
    print("PACKED", SHEET, width, height, os.path.getsize(SHEET))


def add_box(name, size, location):
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    box = bpy.context.active_object
    box.name = name
    box.scale = size
    bpy.ops.object.transform_apply(scale=True)
    return box


def add_fuel(fire):
    """Pools of it along the track, fed unevenly, so it stands up in licks."""
    rng = numpy.random.default_rng(5)
    reach = LENGTH + OVER + 0.2
    pools = []
    for index in range(fire["pools"]):
        across = float(rng.uniform(-0.09, 0.09))
        at = ((index + float(rng.uniform(0.1, 0.9))) / fire["pools"] - 0.5) * reach
        size = float(rng.uniform(*fire["wide"]))
        bpy.ops.mesh.primitive_uv_sphere_add(radius=1, location=(at, across, 0.02), segments=16, ring_count=8)
        pool = bpy.context.active_object
        pool.scale = (size, size * 0.6, 0.035)
        pools.append(pool)
    with bpy.context.temp_override(active_object=pools[0], selected_editable_objects=pools):
        bpy.ops.object.join()
    fuel = pools[0]
    bpy.context.view_layer.objects.active = fuel
    bpy.ops.object.select_all(action="DESELECT")
    fuel.select_set(True)
    bpy.ops.object.transform_apply(location=True, scale=True)
    flowing = fuel.modifiers.new("Fluid", "FLUID")
    flowing.fluid_type = "FLOW"
    flow = flowing.flow_settings
    flow.flow_type = "FIRE"
    flow.flow_behavior = "INFLOW"
    flow.flow_source = "MESH"
    flow.surface_distance = 0.6
    flow.fuel_amount = fire["fuel"]
    flow.temperature = 1.6
    clouds = bpy.data.textures.new("Fuel", "CLOUDS")
    clouds.noise_scale = 0.3
    clouds.noise_depth = 2
    clouds.contrast = 2.6
    clouds.intensity = 0.95
    flow.use_texture = True
    flow.noise_texture = clouds
    flow.texture_size = 1.0
    for frame, offset in ((1, 0.0), (LAST, 5.0)):
        flow.texture_offset = offset
        flow.keyframe_insert("texture_offset", frame=frame)
    fuel.hide_render = True


def get_light():
    """All of a rich flame glows; of a lean one only the sheet it burns in."""
    material = bpy.data.materials.new("Light")
    material.use_nodes = True
    nodes, links = material.node_tree.nodes, material.node_tree.links
    nodes.clear()
    output = nodes.new("ShaderNodeOutputMaterial")
    heat = nodes.new("ShaderNodeAttribute")
    heat.attribute_name = "flame"
    ramp = nodes.new("ShaderNodeValToRGB").color_ramp
    stops = ((0.0, 0.0), (1.0, 1.0)) if KIND == "rich" else ((0.04, 0.0), (0.3, 1.0))
    for element, (at, value) in zip(ramp.elements, stops):
        element.position = at
        element.color = (value, value, value, 1)
    if KIND == "lean":
        for at, value in ((0.55, 0.35), (1.0, 0.1)):
            ramp.elements.new(at).color = (value, value, value, 1)
    colors = nodes["Color Ramp"]
    glow = nodes.new("ShaderNodeEmission")
    strength = nodes.new("ShaderNodeMath")
    strength.operation = "MULTIPLY"
    strength.inputs[1].default_value = 4.0
    links.new(heat.outputs["Fac"], colors.inputs["Fac"])
    links.new(colors.outputs["Color"], strength.inputs[0])
    links.new(strength.outputs["Value"], glow.inputs["Strength"])
    links.new(glow.outputs["Emission"], output.inputs["Volume"])
    return material


def build():
    scene = bpy.context.scene
    fire = FIRE[KIND]
    for thing in list(bpy.data.objects):
        bpy.data.objects.remove(thing, do_unlink=True)
    scene.render.fps = FPS
    scene.frame_start = 1
    scene.frame_end = LAST
    high = HIGH[KIND] + 0.35
    domain = add_box("Domain", (LENGTH + OVER + 0.5, DEEP[KIND], high), (0, 0, high / 2 - 0.06))
    modifier = domain.modifiers.new("Fluid", "FLUID")
    modifier.fluid_type = "DOMAIN"
    settings = modifier.domain_settings
    settings.domain_type = "GAS"
    settings.resolution_max = 150 if PREVIEW else 300
    settings.use_adaptive_domain = False
    settings.vorticity = fire["swirl"] / 3
    settings.alpha = 1.0
    settings.beta = fire["beta"]
    settings.burning_rate = fire["burning"]
    settings.flame_smoke = 0.0
    settings.flame_vorticity = fire["swirl"]
    settings.flame_ignition = 1.5
    settings.flame_max_temp = 3.0
    settings.use_noise = not PREVIEW
    settings.noise_scale = 2
    settings.noise_strength = 0.5 if KIND == "rich" else 0.1
    settings.cache_type = "ALL"
    settings.cache_frame_start = 1
    settings.cache_frame_end = LAST
    settings.cache_directory = os.path.join(OUT, KIND, "cache")
    add_fuel(fire)
    domain.data.materials.append(get_light())
    world = bpy.data.worlds.new("Dark")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0
    scene.world = world

    up = Vector((0, math.sin(TILT), math.cos(TILT)))
    view = Vector((0, -math.cos(TILT), math.sin(TILT)))
    bpy.ops.object.camera_add(location=up * (HIGH[KIND] / 2 - BASE) + view * 10)
    camera = bpy.context.active_object
    camera.data.type = "ORTHO"
    camera.data.ortho_scale = LENGTH + OVER
    camera.rotation_euler = (math.pi / 2 - TILT, 0, 0)
    scene.camera = camera
    os.makedirs(os.path.join(OUT, KIND), exist_ok=True)
    # Mantaflow leaves its noise where it runs.
    os.chdir(os.path.join(OUT, KIND))
    bpy.context.view_layer.objects.active = domain
    with bpy.context.temp_override(object=domain, active_object=domain):
        bpy.ops.fluid.bake_all()
    print("BAKED", OUT)


def render():
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 12 if PREVIEW else 32
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 0
    scene.render.resolution_x = round((LENGTH + OVER) * SCALE)
    scene.render.resolution_y = round(HIGH[KIND] * SCALE)
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.image_settings.color_depth = "16"
    scene.view_settings.view_transform = "Raw"
    for index in range(FIRST, LAST + 1):
        scene.frame_set(index)
        scene.render.filepath = frame_path(KIND, index)
        bpy.ops.render.render(write_still=True)
    print("RENDERED", OUT, KIND)


if KIND == "pack":
    pack()
else:
    build()
    render()
