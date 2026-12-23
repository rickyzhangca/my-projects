import { TUBE_POINTS, TUBES } from "@/lib/time-machine/timecar-tubes";
import tubeLight from "@/lib/time-machine/tube-light.glsl?raw";
import { buildProgram } from "@/lib/webgl-program";

import sceneSource from "../room/room-scene.glsl?raw";
import { ROOM_UNIFORMS } from "../room/room-uniforms";
import bodySource from "./shaders/body.glsl?raw";
import burstSource from "./shaders/burst.glsl?raw";
import carDepthVertexSource from "./shaders/car-depth-vertex.glsl?raw";
import carDepthSource from "./shaders/car-depth.glsl?raw";
import carLightSource from "./shaders/car-light.glsl?raw";
import carPictureSource from "./shaders/car-picture.glsl?raw";
import carVertexSource from "./shaders/car-vertex.glsl?raw";
import carSource from "./shaders/car.glsl?raw";
import contactSource from "./shaders/contact.glsl?raw";
import flamesVertexSource from "./shaders/flames-vertex.glsl?raw";
import flamesSource from "./shaders/flames.glsl?raw";
import glowSource from "./shaders/glow.glsl?raw";
import groundSource from "./shaders/ground.glsl?raw";
import itemsVertexSource from "./shaders/items-vertex.glsl?raw";
import itemsSource from "./shaders/items.glsl?raw";
import photoSource from "./shaders/photo.glsl?raw";
import reachVertexSource from "./shaders/reach-vertex.glsl?raw";
import roadSource from "./shaders/road.glsl?raw";
import shadeVertexSource from "./shaders/shade-vertex.glsl?raw";
import shadeSource from "./shaders/shade.glsl?raw";
import sliceSource from "./shaders/slice.glsl?raw";
import sparkVertexSource from "./shaders/spark-vertex.glsl?raw";
import sparkSource from "./shaders/spark.glsl?raw";
import tracksSource from "./shaders/tracks.glsl?raw";
import tubesVertexSource from "./shaders/tubes-vertex.glsl?raw";
import tubesSource from "./shaders/tubes.glsl?raw";
import wheelSource from "./shaders/wheel.glsl?raw";
import { SAMPLERS } from "./units";

const HEADER = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DArray;
`;
const SCREEN_VERTEX = `#version 300 es
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0;
  gl_Position = vec4(corner, 0.0, 1.0);
}`;

/** Every uniform any pass reads; a pass has only its own. */
const UNIFORMS = [
  "uAxes",
  "uBox",
  "uBurn",
  "uBurnLength",
  "uBurst",
  "uBurstSheet",
  "uCar",
  "uCharge",
  "uDensity",
  "uDesk",
  "uDeskColor",
  "uEye",
  "uFacing",
  "uFire",
  "uFloor",
  "uGlow",
  "uGlowStep",
  "uItems",
  "uLens",
  "uMirror",
  "uPages",
  "uPaint",
  "uPicture",
  "uPose",
  "uWitness",
  "uRide",
  "uRolled",
  "uRoad",
  "uRoomAxes",
  "uRoomBox",
  "uRoomOrigin",
  "uRoomTone",
  "uRush",
  "uShadeBox",
  "uShadeTone",
  "uShake",
  "uSheet",
  "uSlice",
  "uTime",
  "uTubeBox",
  "uTubePhoto",
  "uTubePoint",
  "uTubeScreen",
  "uTubeShare",
  "uTubeWays",
  "uViewport",
  "uWheel",
  "uWorn",
  ...ROOM_UNIFORMS,
] as const;

/** Only its depth is wanted. */
const NOTHING = `
void main() {}`;

export interface Pass {
  at: Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;
  program: WebGLProgram;
}

export type Passes = Awaited<ReturnType<typeof createPasses>>;

export const createPasses = async (gl: WebGL2RenderingContext) => {
  const build = async (
    name: string,
    vertex: string,
    fragment: string
  ): Promise<Pass> => {
    const program = await buildProgram(gl, name, vertex, fragment);
    const at = Object.fromEntries(
      UNIFORMS.map((uniform) => [
        uniform,
        gl.getUniformLocation(program, uniform),
      ])
    ) as Pass["at"];
    gl.useProgram(program);
    for (const [uniform, unit] of Object.entries(SAMPLERS)) {
      gl.uniform1i(at[uniform as keyof typeof SAMPLERS], unit);
    }
    return { at, program };
  };
  const road = HEADER + roadSource;
  const scene = road + sceneSource;
  const counts = `#define TUBES ${TUBES.length}\n#define TUBE_COUNT ${TUBE_POINTS.length}\n`;
  const [
    car,
    carDepth,
    ground,
    items,
    reach,
    shade,
    slice,
    flames,
    glow,
    spark,
    tracks,
    tubes,
  ] = await Promise.all([
    build(
      "Car",
      road + photoSource + bodySource + carVertexSource,
      scene + photoSource + carPictureSource + wheelSource + carSource
    ),
    build(
      "Car depth",
      road + photoSource + bodySource + carDepthVertexSource,
      road + carDepthSource
    ),
    build(
      "Ground",
      SCREEN_VERTEX,
      road + carLightSource + contactSource + groundSource
    ),
    build("Items", road + itemsVertexSource, road + itemsSource),
    build("Reach", HEADER + photoSource + reachVertexSource, HEADER + NOTHING),
    build("Shade", road + shadeVertexSource, road + shadeSource),
    build("Slice", SCREEN_VERTEX, scene + carLightSource + sliceSource),
    build("Flames", road + flamesVertexSource, road + flamesSource),
    build("Glow", SCREEN_VERTEX, HEADER + glowSource),
    build(
      "Spark",
      road + photoSource + bodySource + sparkVertexSource,
      road + burstSource + sparkSource
    ),
    build("Tracks", SCREEN_VERTEX, road + tracksSource),
    build(
      "Tubes",
      road + counts + tubesVertexSource,
      road + counts + tubeLight + tubesSource
    ),
  ]);
  return {
    car,
    carDepth,
    flames,
    glow,
    ground,
    items,
    reach,
    shade,
    slice,
    spark,
    tracks,
    tubes,
  };
};
