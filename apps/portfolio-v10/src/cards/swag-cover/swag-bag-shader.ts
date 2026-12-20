import { BAG_LAYERS } from "./swag-bag-shader-layers";
import { BAG_LIGHT } from "./swag-bag-shader-light";
import { BAG_MAIN } from "./swag-bag-shader-main";
import { BAG_SHAPE } from "./swag-bag-shader-shape";
import { BAG_SURFACE } from "./swag-bag-shader-surface";
import { BAG_UNIFORMS } from "./swag-bag-shader-uniforms";

/**
 * GLSL for the swag bag: the front of an embossed, satin-finish silver pouch
 * puffed with air over its stickers (film height from `swag-bag.ts`), with a
 * printed title and a clear window onto the pile.
 *
 * The laminate carries a fine diamond emboss everywhere but the window and a
 * finer, deeper knurl on its heat seals and zip band, as anti-slip matte
 * pouches do. The emboss is shaded per pixel from its analytic slope at four
 * points per pixel, and fades into extra roughness where the bag is drawn too
 * small to resolve it, so it never shimmers.
 *
 * The film's folds come from a cloth simulation baked in Blender
 * (`tools/blender/swag-bag-wrinkles.py`): sealed film barely stretches, so
 * as the pouch fills, it puckers along the welds and folds off the corners.
 * The live film solver makes the dome; the bake adds its folds.
 *
 * The top: a knurled seal, a strip of loose header film, and the zip band
 * with its two tracks. The zip parts segment by segment (`swag-zip.ts`): the
 * front half of the band, and the film under it, are drawn down and lifted
 * toward the viewer, shaded in the film's own coordinates so the emboss and
 * print travel with it, and the slit shows the bag's metallised inside.
 * `uLayer` 0 draws the whole bag; 1 draws only what lies below the parting
 * zip, so the loose stickers, which lie between the two layers in the DOM,
 * rise out of the slit over the back track and behind the front lip.
 *
 * Lighting is linear: `uKeyColor` is the key light's irradiance and the room
 * is an analytic studio environment (a softbox off toward the key, a dim
 * ceiling, a dark room and a cool strip opposite).
 */

export const SWAG_BAG_VERTEX = /* glsl */ `#version 300 es
in vec2 aCorner;
uniform vec2 uSize;
out vec2 vLocal;
void main() {
  vLocal = aCorner * uSize;
  gl_Position = vec4(aCorner.x * 2.0 - 1.0, 1.0 - aCorner.y * 2.0, 0.0, 1.0);
}
`;

export const SWAG_BAG_FRAGMENT = [
  BAG_UNIFORMS,
  BAG_SHAPE,
  BAG_SURFACE,
  BAG_LIGHT,
  BAG_LAYERS,
  BAG_MAIN,
].join("");
