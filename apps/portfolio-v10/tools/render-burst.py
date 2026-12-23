"""
Simulates and renders the burst the toy time machine is gone in, after the
film: a cloud of white vapour, lit from inside. The film ran its explosion
backwards, so the shader does as well: the sheet is the burst opening, and the
cloud it leaves. The jets that shoot out of it are not in it: they move too
fast for its frames, and `jets.ts` draws them. Mantaflow, rendered by Cycles
from the side and a little above, as the journey's camera sees it.

  blender --background --factory-startup --python tools/render-burst.py -- <out dir> [--preview] [--bake | --render | --pack] [--sheet <path>]

`--bake` stops after the simulation, `--render` starts from one already there,
and `--pack` only repacks frames already rendered. `--preview` is a quick,
coarse run. It packs, with cwebp, into `--sheet` (by default
`src/assets/timecar/burst.webp`).

The sheet is grey: three blocks of `COLS` by `ROWS` cells, one above another,
so chroma subsampling cannot mix them. From the top: the light from inside it;
what it shows of the light around it; how much it covers. The layout must
match `burst.glsl` and `burst.ts` in `src/components/time-machine/journey/`.
"""

import math
import os
import random
import subprocess
import sys

import bpy
import numpy
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
OUT = os.path.abspath(argv[0] if argv else "burst-frames")
PREVIEW = "--preview" in argv
SHEET = (
    argv[argv.index("--sheet") + 1]
    if "--sheet" in argv
    else os.path.join(
        os.path.dirname(os.path.abspath(__file__)), "..", "src", "assets", "timecar", "burst.webp"
    )
)

COLS = 5
ROWS = 5
CELL = 384
FPS = 24
# The burst frame by frame, then the cloud it leaves, further and further apart.
FRAMES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 16, 18, 21, 24, 28, 32, 37, 42, 48, 54, 61, 68]
LAST = FRAMES[-1]
# The frame: metres across, square, its bottom this far under the ground.
SIZE = 8.4
BELOW = 1.2
TILT = math.radians(24)
LOBES = 110
# How bright the light inside is packed: 1 - exp(-gain * rendered).
GAIN = 2.4
FEATHER = 0.05


def frame_path(name, index):
    return os.path.join(OUT, f"{name}-{index:04d}.png")


def load(name, index):
    image = bpy.data.images.load(frame_path(name, index))
    # Saved raw; read as sRGB it would come back darker.
    image.colorspace_settings.name = "Non-Color"
    width, height = image.size
    pixels = numpy.array(image.pixels[:], dtype=numpy.float32).reshape(height, width, 4)
    bpy.data.images.remove(image)
    return pixels[::-1]


def pack():
    size = load("inner", FRAMES[0]).shape[0]
    blocks = numpy.zeros((3, ROWS * size, COLS * size), dtype=numpy.float32)
    line = numpy.minimum(numpy.arange(size) + 0.5, size - numpy.arange(size) - 0.5)
    ramp = numpy.clip(line / size / FEATHER, 0, 1)
    ramp = ramp * ramp * (3 - 2 * ramp)
    feather = numpy.outer(ramp, ramp)
    for index, frame in enumerate(FRAMES):
        inner = load("inner", frame)[..., :3].mean(axis=2)
        cover = numpy.clip(1 - load("cover", frame)[..., 0], 0, 1)
        around = load("around", frame)[..., :3].mean(axis=2)
        row, col = divmod(index, COLS)
        at = (slice(row * size, (row + 1) * size), slice(col * size, (col + 1) * size))
        blocks[0][at] = (1 - numpy.exp(-GAIN * inner)) * feather
        blocks[1][at] = around * feather
        blocks[2][at] = cover * feather
    print("PEAKS", [float(block.max()) for block in blocks])
    sheet = numpy.clip(numpy.concatenate(blocks), 0, 1)
    height, width = sheet.shape
    image = bpy.data.images.new("Sheet", width, height, alpha=False)
    rgba = numpy.ones((height, width, 4), dtype=numpy.float32)
    rgba[:, :, :3] = sheet[::-1, :, None]
    image.pixels.foreach_set(rgba.ravel())
    png = os.path.join(OUT, "sheet.png")
    image.filepath_raw = png
    image.file_format = "PNG"
    bpy.context.scene.view_settings.view_transform = "Raw"
    image.save()
    subprocess.run(["cwebp", "-quiet", "-q", "74", "-m", "6", png, "-o", SHEET], check=True)
    print("PACKED", SHEET, width, height, os.path.getsize(SHEET))


def add_flow(name, place, radius, density, temperature, frames):
    """A ball that gives off vapour for these frames."""
    bpy.ops.mesh.primitive_uv_sphere_add(radius=radius, location=place, segments=32, ring_count=16)
    ball = bpy.context.active_object
    ball.name = name
    ball.hide_render = True
    # Torn, not round: no two sides of it alike.
    rough = ball.modifiers.new("Rough", "DISPLACE")
    rough.texture = bpy.data.textures.new(name, "CLOUDS")
    rough.texture.noise_scale = 0.7
    rough.texture.noise_depth = 3
    rough.strength = 1.3
    rough.mid_level = 0.45
    # Each takes its shape from elsewhere in the noise.
    rough.texture_coords = "GLOBAL"
    modifier = ball.modifiers.new("Fluid", "FLUID")
    modifier.fluid_type = "FLOW"
    flow = modifier.flow_settings
    flow.flow_type = "SMOKE"
    flow.flow_behavior = "INFLOW"
    flow.flow_source = "MESH"
    flow.surface_distance = 0.6
    flow.density = density
    flow.temperature = temperature
    first, last = frames
    for frame, isOn in ((1, first <= 1), (first, True), (last, False)):
        flow.use_inflow = isOn
        flow.keyframe_insert("use_inflow", frame=frame)
    return ball, flow


def add_lobes():
    """Balls of vapour thrown apart, swelling as they go: a head like a cauliflower."""
    dice = random.Random(88)
    for index in range(LOBES):
        around = 2 * math.pi * (index * 0.618034 % 1)
        # Even over the half sphere, a little more of it low.
        up = math.asin(((index + 0.5) / LOBES) ** 1.25)
        way = Vector((math.cos(around) * math.cos(up), 0.8 * math.sin(around) * math.cos(up), math.sin(up)))
        # Along the car it lies long and low, behind it most of all.
        way.x *= 1.3 if way.x > 0 else 1.15
        reach = 1.95 * dice.uniform(0.25, 1.08) ** 0.6
        ends = dice.uniform(0.16, 0.44)
        lasts = dice.randint(5, 9)
        middle = Vector((0.1, 0, 0.45))
        ball, flow = add_flow(f"Lobe{index}", middle, 1.0, dice.uniform(0.5, 1.0), 0.15, (1, lasts))
        flow.subframes = 3
        flow.use_initial_velocity = True
        flow.velocity_factor = 0.55
        flow.velocity_normal = 1.6
        clouds = bpy.data.textures.new(f"Lobe{index}", "CLOUDS")
        clouds.noise_scale = 0.24
        clouds.noise_depth = 4
        clouds.contrast = 2.6
        flow.use_texture = True
        flow.noise_texture = clouds
        flow.texture_size = 1.0
        flow.texture_offset = index * 1.7
        for frame in range(1, lasts + 1):
            gone = 1 - math.exp(-2.6 * frame / lasts)
            ball.location = middle + way * reach * gone
            ball.location.z = max(0.1, ball.location.z)
            ball.scale = [0.2 + (ends - 0.2) * gone] * 3
            ball.keyframe_insert("location", frame=frame)
            ball.keyframe_insert("scale", frame=frame)


def build():
    scene = bpy.context.scene
    for thing in list(bpy.data.objects):
        bpy.data.objects.remove(thing, do_unlink=True)
    scene.render.fps = FPS
    scene.frame_start = 1
    scene.frame_end = LAST
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 2.7))
    domain = bpy.context.active_object
    domain.name = "Domain"
    domain.scale = (9.4, 8.0, 5.6)
    bpy.ops.object.transform_apply(scale=True)
    modifier = domain.modifiers.new("Fluid", "FLUID")
    modifier.fluid_type = "DOMAIN"
    settings = modifier.domain_settings
    settings.domain_type = "GAS"
    settings.resolution_max = 112 if PREVIEW else 168
    settings.use_adaptive_domain = True
    settings.vorticity = 0.5
    settings.alpha = 0.1
    settings.beta = 0.5
    settings.use_dissolve_smoke = True
    settings.dissolve_speed = 70
    settings.use_dissolve_smoke_log = True
    settings.use_noise = True
    settings.noise_scale = 2
    settings.noise_strength = 1.4
    settings.cache_type = "ALL"
    settings.cache_frame_start = 1
    settings.cache_frame_end = LAST
    settings.cache_directory = os.path.join(OUT, "cache")
    bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, 0))
    ground = bpy.context.active_object
    ground.hide_render = True
    ground.modifiers.new("Fluid", "FLUID").fluid_type = "EFFECTOR"
    add_lobes()

    material = bpy.data.materials.new("Vapour")
    material.use_nodes = True
    nodes, links = material.node_tree.nodes, material.node_tree.links
    nodes.clear()
    output = nodes.new("ShaderNodeOutputMaterial")
    volume = nodes.new("ShaderNodeVolumePrincipled")
    volume.name = "Volume"
    volume.inputs["Density"].default_value = 7.0
    volume.inputs["Anisotropy"].default_value = 0.1
    links.new(volume.outputs["Volume"], output.inputs["Volume"])
    domain.data.materials.append(material)

    world = bpy.data.worlds.new("Sky")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (1, 1, 1, 1)
    scene.world = world
    bpy.ops.object.light_add(type="SUN", location=(0, 0, 10))
    sun = bpy.context.active_object
    sun.name = "Sun"
    sun.data.angle = math.radians(30)
    sun.rotation_mode = "QUATERNION"
    sun.rotation_quaternion = Vector((-0.45, -0.35, 0.85)).to_track_quat("Z", "Y")
    # What goes off in the middle of it, and lights it from there.
    lights = ((0, 0, 1.1, 1.0), (-1.1, -0.5, 0.8, 0.7), (1.1, -0.5, 0.7, 0.7), (0, -1.0, 0.7, 0.7), (-0.4, -0.3, 1.7, 0.6))
    for index, (x, y, z, power) in enumerate(lights):
        bpy.ops.object.light_add(type="POINT", location=(x, y, z), radius=0.8)
        core = bpy.context.active_object
        core.name = f"Core{index}"
        core["power"] = power

    up = Vector((0, math.sin(TILT), math.cos(TILT)))
    view = Vector((0, -math.cos(TILT), math.sin(TILT)))
    bpy.ops.object.camera_add(location=up * (SIZE / 2 - BELOW) + view * 20)
    camera = bpy.context.active_object
    camera.data.type = "ORTHO"
    camera.data.ortho_scale = SIZE
    camera.data.clip_end = 100
    camera.rotation_euler = (math.pi / 2 - TILT, 0, 0)
    scene.camera = camera

    os.makedirs(OUT, exist_ok=True)
    bpy.context.view_layer.objects.active = domain
    with bpy.context.temp_override(object=domain, active_object=domain):
        bpy.ops.fluid.bake_all()
    # Only the file saved here knows its cache is baked.
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "scene.blend"), copy=True)
    print("BAKED", OUT)


def use_gpu(scene):
    scene.render.engine = "CYCLES"
    preferences = bpy.context.preferences.addons["cycles"].preferences
    scene.cycles.device = "CPU"
    for kind in ("OPTIX", "CUDA", "METAL"):
        try:
            preferences.compute_device_type = kind
        except TypeError:
            continue
        preferences.get_devices()
        if any(device.type == kind for device in preferences.devices):
            for device in preferences.devices:
                device.use = device.type == kind
            scene.cycles.device = "GPU"
            break
    scene.cycles.samples = 24 if PREVIEW else 48
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 12
    scene.cycles.volume_bounces = 8


# What each pass sees by: the sky, the sun, the light inside, the vapour's own.
PASSES = {
    "inner": (0.0, 0.0, 95.0, 0.975),
    "around": (0.45, 2.4, 0.0, 0.9),
    # Black against a white sky: what gets through it, which unlike an alpha
    # is denoised.
    "cover": (1.0, 0.0, 0.0, 0.0),
}


def set_pass(name):
    scene = bpy.context.scene
    sky, sun, core, albedo = PASSES[name]
    scene.world.node_tree.nodes["Background"].inputs["Strength"].default_value = sky
    # The sky lights it, and is seen only by what it shows through.
    scene.world.cycles_visibility.camera = name == "cover"
    bpy.data.objects["Sun"].data.energy = sun
    for thing in bpy.data.objects:
        if thing.name.startswith("Core"):
            thing.data.energy = core * thing["power"]
    nodes = bpy.data.materials["Vapour"].node_tree.nodes
    nodes["Volume"].inputs["Color"].default_value = (albedo, albedo, albedo, 1)


def render():
    scene = bpy.context.scene
    use_gpu(scene)
    scene.render.resolution_x = scene.render.resolution_y = 192 if PREVIEW else CELL
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = False
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.image_settings.color_depth = "16"
    scene.view_settings.view_transform = "Raw"
    for name in PASSES:
        set_pass(name)
        for index in FRAMES:
            scene.frame_set(index)
            scene.render.filepath = frame_path(name, index)
            bpy.ops.render.render(write_still=True)
    print("RENDERED", OUT)


if __name__ == "__main__":
    if "--render" in argv:
        bpy.ops.wm.open_mainfile(filepath=os.path.join(OUT, "scene.blend"))
    elif "--pack" not in argv:
        build()
    if "--bake" not in argv:
        if "--pack" not in argv:
            render()
        pack()
