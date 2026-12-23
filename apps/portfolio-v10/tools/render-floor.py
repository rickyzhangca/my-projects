"""
Renders the surface of the dark room's floor: concrete, power trowelled and
polished, with pits, hairline cracks and patches where the polish is worn off.
It repeats without a seam: its noise is taken on a torus, in four dimensions.

  blender --background --factory-startup --python tools/render-floor.py -- <out dir> [--sheet <path>]

It packs, with cwebp, into `--sheet` (by default `src/assets/time-machine/
floor.webp`). The sheet is grey, so chroma subsampling cannot mix its parts:
three squares side by side, the slope to the right, the slope downwards (both
0.5 where it is level) and how rough it is. `baked-sheet.ts` in
`src/components/time-machine/` puts them together again.
"""

import math
import os
import subprocess
import sys

import bpy
import numpy

argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
OUT = os.path.abspath(argv[0] if argv else "floor-frames")
HERE = os.path.dirname(os.path.abspath(__file__))
SHEET = (
    argv[argv.index("--sheet") + 1]
    if "--sheet" in argv
    else os.path.join(HERE, "..", "src", "assets", "time-machine", "floor.webp")
)

SIZE = 768
# Slopes are packed as 0.5 + slope / (2 * STEEP); room-floor.glsl has it too.
STEEP = 0.25


class Graph:
    """Node by node, so a formula reads like one."""

    def __init__(self, tree):
        self.nodes, self.links = tree.nodes, tree.links

    def put(self, value, socket):
        if isinstance(value, (int, float)):
            socket.default_value = value
        else:
            self.links.new(value, socket)

    def math(self, operation, *values):
        node = self.nodes.new("ShaderNodeMath")
        node.operation = operation
        for value, socket in zip(values, node.inputs):
            self.put(value, socket)
        return node.outputs[0]

    def ramp(self, value, low, high):
        node = self.nodes.new("ShaderNodeMapRange")
        node.interpolation_type = "SMOOTHSTEP"
        self.put(value, node.inputs["Value"])
        node.inputs["From Min"].default_value = low
        node.inputs["From Max"].default_value = high
        return node.outputs["Result"]

    def add(self, *values):
        total = values[0]
        for value in values[1:]:
            total = self.math("ADD", total, value)
        return total

    def torus(self, u, v, across, down, seed):
        """Where a point lies in four dimensions, `across` and `down` features a tile."""
        turn = 2 * math.pi
        parts = []
        for at, count in ((u, across), (v, down)):
            angle = self.math("MULTIPLY", at, turn)
            for wave in ("COSINE", "SINE"):
                part = self.math("MULTIPLY", self.math(wave, angle), count / turn)
                parts.append(self.math("ADD", part, seed))
        node = self.nodes.new("ShaderNodeCombineXYZ")
        for part, socket in zip(parts, node.inputs):
            self.put(part, socket)
        return node.outputs[0], parts[3]

    def noise(self, at, detail=2.0, rough=0.5):
        node = self.nodes.new("ShaderNodeTexNoise")
        node.noise_dimensions = "4D"
        self.put(at[0], node.inputs["Vector"])
        self.put(at[1], node.inputs["W"])
        node.inputs["Scale"].default_value = 1
        node.inputs["Detail"].default_value = detail
        node.inputs["Roughness"].default_value = rough
        return node.outputs[0]

    def cracks(self, at):
        node = self.nodes.new("ShaderNodeTexVoronoi")
        node.voronoi_dimensions = "4D"
        node.feature = "DISTANCE_TO_EDGE"
        self.put(at[0], node.inputs["Vector"])
        self.put(at[1], node.inputs["W"])
        node.inputs["Scale"].default_value = 1
        return node.outputs["Distance"]


def draw(graph):
    """The height, in tenths of a thousandth of a tile, and the roughness."""
    place = graph.nodes.new("ShaderNodeTexCoord").outputs["Window"]
    split = graph.nodes.new("ShaderNodeSeparateXYZ")
    graph.links.new(place, split.inputs[0])
    u, v = split.outputs[0], split.outputs[1]

    # The trowel went round and round: what it left is bent, not straight.
    bend = graph.noise(graph.torus(u, v, 3, 3, 3.1))
    bent = graph.math("MULTIPLY_ADD", bend, 0.16, u)
    leant = graph.math("MULTIPLY_ADD", bend, -0.12, v)
    waves = graph.noise(graph.torus(u, v, 5, 5, 0.0), 1.0)
    swept = graph.noise(graph.torus(bent, leant, 5, 46, 7.7), 3.0, 0.55)
    grain = graph.noise(graph.torus(u, v, 120, 120, 1.9), 2.0, 0.6)
    pits = graph.ramp(graph.noise(graph.torus(u, v, 60, 60, 5.3), 1.0), 0.72, 0.8)
    torn = graph.noise(graph.torus(u, v, 14, 14, 2.2), 4.0)
    shift = graph.math("MULTIPLY", graph.math("SUBTRACT", torn, 0.5), 0.12)
    edge = graph.cracks(graph.torus(graph.math("ADD", u, shift), graph.math("SUBTRACT", v, shift), 3.2, 3.2, 4.4))
    where = graph.ramp(graph.noise(graph.torus(u, v, 4, 4, 8.8)), 0.56, 0.68)
    crack = graph.math("MULTIPLY", graph.math("SUBTRACT", 1.0, graph.ramp(edge, 0.0, 0.0065)), where)

    height = graph.add(
        graph.math("MULTIPLY", waves, 42.0),
        graph.math("MULTIPLY", swept, 5.5),
        graph.math("MULTIPLY", grain, 1.1),
        graph.math("MULTIPLY", pits, -3.0),
        graph.math("MULTIPLY", crack, -3.5),
    )
    worn = graph.ramp(graph.noise(graph.torus(u, v, 6, 6, 6.6), 6.0, 0.62), 0.4, 0.64)
    rough = graph.add(
        graph.math("MULTIPLY", worn, 0.5),
        graph.math("MULTIPLY", swept, 0.32),
        graph.math("MULTIPLY", grain, 0.18),
        graph.math("MULTIPLY", pits, 0.25),
        graph.math("MULTIPLY", crack, 0.22),
    )
    return height, rough


def render():
    scene = bpy.context.scene
    for thing in list(bpy.data.objects):
        bpy.data.objects.remove(thing, do_unlink=True)
    bpy.ops.mesh.primitive_plane_add(size=2)
    plane = bpy.context.active_object
    material = bpy.data.materials.new("Floor")
    material.use_nodes = True
    material.node_tree.nodes.clear()
    graph = Graph(material.node_tree)
    height, rough = draw(graph)
    joined = graph.nodes.new("ShaderNodeCombineXYZ")
    graph.links.new(height, joined.inputs[0])
    graph.links.new(rough, joined.inputs[1])
    glow = graph.nodes.new("ShaderNodeEmission")
    graph.links.new(joined.outputs[0], glow.inputs["Color"])
    output = graph.nodes.new("ShaderNodeOutputMaterial")
    graph.links.new(glow.outputs[0], output.inputs["Surface"])
    plane.data.materials.append(material)
    bpy.ops.object.camera_add(location=(0, 0, 2))
    camera = bpy.context.active_object
    camera.data.type = "ORTHO"
    camera.data.ortho_scale = 1
    scene.camera = camera
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 16
    scene.cycles.use_denoising = False
    scene.render.resolution_x = scene.render.resolution_y = SIZE
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = "Raw"
    scene.render.image_settings.file_format = "OPEN_EXR"
    scene.render.image_settings.color_depth = "32"
    scene.render.image_settings.color_mode = "RGB"
    os.makedirs(OUT, exist_ok=True)
    scene.render.filepath = os.path.join(OUT, "floor.exr")
    bpy.ops.render.render(write_still=True)


def pack():
    image = bpy.data.images.load(os.path.join(OUT, "floor.exr"))
    pixels = numpy.array(image.pixels[:], dtype=numpy.float32).reshape(SIZE, SIZE, 4)[::-1]
    # Tenths of a thousandth of a tile, over texels of a tile.
    height = pixels[..., 0] * 1e-4 * SIZE
    slopes = [(numpy.roll(height, -1, axis) - numpy.roll(height, 1, axis)) / 2 for axis in (1, 0)]
    print("SLOPES", [(float(slope.std()), float(abs(slope).max())) for slope in slopes])
    rough = pixels[..., 1]
    print("ROUGH", float(rough.min()), float(rough.mean()), float(rough.max()))
    parts = [0.5 + slope / (2 * STEEP) for slope in slopes] + [rough]
    sheet = numpy.clip(numpy.concatenate(parts, axis=1), 0, 1)
    out = bpy.data.images.new("Sheet", SIZE * 3, SIZE, alpha=False)
    out.colorspace_settings.name = "Non-Color"
    rgba = numpy.ones((SIZE, SIZE * 3, 4), dtype=numpy.float32)
    rgba[:, :, :3] = sheet[::-1, :, None]
    out.pixels.foreach_set(rgba.ravel())
    png = os.path.join(OUT, "sheet.png")
    out.filepath_raw = png
    out.file_format = "PNG"
    out.save()
    os.makedirs(os.path.dirname(os.path.abspath(SHEET)), exist_ok=True)
    subprocess.run(["cwebp", "-quiet", "-q", "80", "-m", "6", png, "-o", SHEET], check=True)
    print("PACKED", SHEET, os.path.getsize(SHEET))


render()
pack()
