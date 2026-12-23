import { ZIP_SEGMENTS } from "@/lib/swag/swag-zip";

/** GLSL for the swag bag (see swag-bag-shader.ts). Header, uniforms and the constants of the bag's materials and lights. */
export const BAG_UNIFORMS = /* glsl */ `#version 300 es
precision highp float;

#define ZIP_SEGMENTS ${ZIP_SEGMENTS}

in vec2 vLocal;
out vec4 outColor;

uniform vec2 uSize;
/** Device px per local px. */
uniform float uPixel;
/** 0: the whole bag. 1: only what lies below the parting zip. */
uniform float uLayer;

uniform sampler2D uFilm;
uniform vec2 uGrid;
uniform float uCell;
uniform sampler2D uContents;
uniform sampler2D uPrint;
/** Baked folds: mid grey 0, uFoldScale grey levels (of 255) per px. */
uniform sampler2D uFolds;
uniform vec2 uFoldGrid;
uniform float uFoldCell;
uniform float uFoldScale;
/**
 * Baked sealing marks (tools/blender/swag-bag-process-bake.py): the puckers
 * a cooling weld pulls into the film, the jaw's groove and squeezed-out
 * bead, the doubled corners and the window's step. Same encoding as uFolds.
 */
uniform sampler2D uProcess;
uniform vec2 uProcessGrid;
uniform float uProcessCell;
uniform float uProcessScale;

uniform vec3 uKeyPos;
uniform vec3 uKeyColor;
uniform vec3 uEnvTint;
uniform vec3 uAmbient;
// The dark studio's horizon tube (studio-rig.wgsl), in local px:
// xyz its two ends, w of A the night mix, w of B the glow.
uniform vec4 uStripA;
uniform vec4 uStripB;
// rgb: the strip's colour-temperature tint, w: render pass (1 = normals).
uniform vec4 uLook;
// Screen px per local px, for the tube's falloff.
uniform float uRigScale;
uniform float uEnv;

uniform float uFill;
/** How far each zip segment has parted, 0..1 of the slit's depth. */
uniform float uZipProfile[ZIP_SEGMENTS];
uniform float uZipOpen;
/** fingertip x, y and how hard it presses (0..1) */
uniform vec3 uFinger;
uniform vec4 uWindow;
uniform float uWindowRadius;
/** side seal, top seal, bottom seal, corner radius */
uniform vec4 uSeals;
/** back track y, gap to the front track, the slit's depth, band half width */
uniform vec4 uZip;

const float PI = 3.14159265;
const vec3 VIEW = vec3(0.0, 0.0, 1.0);
/** Aluminium, a touch cool. */
const vec3 FOIL_F0 = vec3(0.80, 0.815, 0.835);
/** The metallised inside of the back panel, seen through the window. */
const vec3 BACK_ALBEDO = vec3(0.50, 0.51, 0.53);
const float FILM_F0 = 0.04;
/**
 * The key's specular share: a desk lamp's sheen on satin, not a white-out.
 * What is left is compressed (soften) so a lamp right overhead glows
 * rather than glares.
 */
const float KEY_SPECULAR = 0.075;
/** Rotated-grid supersampling offsets, in pixels. */
const vec2 RGSS[4] = vec2[4](
  vec2(0.125, 0.375), vec2(0.375, -0.125),
  vec2(-0.125, -0.375), vec2(-0.375, 0.125));
/**
 * A fine diamond emboss on the face, a finer, deeper knurl on the welds:
 * period in local px and the tilt (slope) of each pyramid's facets.
 */
const float EMBOSS_PITCH = 1.9;
const float EMBOSS_TILT = 0.055;
const float KNURL_PITCH = 0.8;
const float KNURL_TILT = 0.12;
/** How strongly the baked folds show. */
const float FOLD_GAIN = 1.6;
/**
 * The front panel is a stiff laminate: a parting zip tips its whole upper
 * part down and toward the viewer, bending from about this far below the
 * zip (px), and lifts its lip this much per px of drop.
 */
const float LIP_REACH = 55.0;
const float LIP_LIFT = 2.4;
/** A bend spreads sideways as it travels away from the narrow zip. */
const float LIP_SPREAD = 0.55;
/**
 * The room's window: a softbox fixed high to the upper left. It stays put
 * whatever the lamp does; the lamp itself is the key.
 */
const vec3 SOFTBOX = vec3(-0.29, -0.38, 0.878);
/** The horizon tube's ends, cool to warm, and its 3-point quadrature. */
/** Night: the tube's sheen on the dome, the edge hairline and its halo. */
const float NIGHT_SHEEN = 1.4;
const float NIGHT_ROOM = 0.8;
const float NIGHT_GLINT = 0.8;
const float NIGHT_PILE = 0.72;
const float NIGHT_FILM_GLINT = 0.16;
const float NIGHT_RIM = 5.0;
const float NIGHT_HALO = 0.6;
const float NIGHT_HALO_WIDTH = 8.0;
const float NIGHT_HALO_REACH = 36.0;
const float NIGHT_WINDOW_RIM = 1.6;
const vec3 STRIP_COOL = vec3(0.88, 0.94, 1.0);
const vec3 STRIP_WARM = vec3(1.0, 0.90, 0.78);
const float STRIP_T[3] = float[3](0.11270167, 0.5, 0.88729833);
const float STRIP_W[3] = float[3](0.27777778, 0.44444444, 0.27777778);

// ---------------------------------------------------------------- shapes

`;
