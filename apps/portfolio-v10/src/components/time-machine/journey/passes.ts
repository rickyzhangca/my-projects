import { TUBE_POINTS, TUBES } from "@/lib/timecar-tubes";
import tubeLight from "@/lib/tube-light.glsl?raw";
import { buildProgram } from "@/lib/webgl-program";

import sceneSource from "../room-scene.glsl?raw";
import { ROOM_UNIFORMS } from "../room-uniforms";
import bodySource from "./body.glsl?raw";
import burstSource from "./burst.glsl?raw";
import carDepthVertexSource from "./car-depth-vertex.glsl?raw";
import carDepthSource from "./car-depth.glsl?raw";
import carLightSource from "./car-light.glsl?raw";
import carPictureSource from "./car-picture.glsl?raw";
import carVertexSource from "./car-vertex.glsl?raw";
import carSource from "./car.glsl?raw";
import contactSource from "./contact.glsl?raw";
import flamesVertexSource from "./flames-vertex.glsl?raw";
import flamesSource from "./flames.glsl?raw";
import glowSource from "./glow.glsl?raw";
import groundSource from "./ground.glsl?raw";
import itemsVertexSource from "./items-vertex.glsl?raw";
import itemsSource from "./items.glsl?raw";
import photoSource from "./photo.glsl?raw";
import reachVertexSource from "./reach-vertex.glsl?raw";
import roadSource from "./road.glsl?raw";
import shadeVertexSource from "./shade-vertex.glsl?raw";
import shadeSource from "./shade.glsl?raw";
import sliceSource from "./slice.glsl?raw";
import sparkVertexSource from "./spark-vertex.glsl?raw";
import sparkSource from "./spark.glsl?raw";
import tracksSource from "./tracks.glsl?raw";
import tubesVertexSource from "./tubes-vertex.glsl?raw";
import tubesSource from "./tubes.glsl?raw";
import { SAMPLERS } from "./units";
import wheelSource from "./wheel.glsl?raw";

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
