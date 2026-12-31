import { getDeskLean } from "@/lib/desk/desk-lean";
import type { Linear2D } from "@/lib/lamp/lamp-shadow";
import { getPlaneLinear } from "@/lib/time-machine/time-machine-projection";

/**
 * Where elements sit on screen and how their CSS transforms rotate and scale
 * vectors, memoized per frame, for the lamp's shadows and lit surfaces.
 */

type Linear = Linear2D;

const IDENTITY: Linear = { a: 1, b: 0, c: 0, d: 1 };

const multiply = (left: Linear, right: Linear): Linear => ({
  a: left.a * right.a + left.c * right.b,
  b: left.b * right.a + left.d * right.b,
  c: left.a * right.c + left.c * right.d,
  d: left.b * right.c + left.d * right.d,
});

const toLinear = (matrix: DOMMatrix): Linear => ({
  a: matrix.a,
  b: matrix.b,
  c: matrix.c,
  d: matrix.d,
});

export const createTransformCache = () => ({
  bounds: new Map<Element, DOMRect>(),
  /** The desk leaning in on the charging car (desk-lean.ts). */
  lean: getDeskLean(),
  linear: new Map<Element, Linear>(),
  styles: new Map<Element, CSSStyleDeclaration>(),
});

type TransformCache = ReturnType<typeof createTransformCache>;

const transformStyle = (element: Element, cache: TransformCache) => {
  let style = cache.styles.get(element);
  if (!style) {
    style = getComputedStyle(element);
    cache.styles.set(element, style);
  }
  return style;
};

const IDENTITY_MATRIX = "matrix(1, 0, 0, 1, 0, 0)";

export const hasOwnTransform = (element: Element, cache: TransformCache) => {
  const style = transformStyle(element, cache);
  return (
    (style.transform !== "none" && style.transform !== IDENTITY_MATRIX) ||
    style.translate !== "none" ||
    style.rotate !== "none" ||
    style.scale !== "none"
  );
};

export const screenBounds = (element: Element, cache: TransformCache) => {
  let rect = cache.bounds.get(element);
  if (!rect) {
    rect = element.getBoundingClientRect();
    cache.bounds.set(element, rect);
  }
  return rect;
};

/**
 * Parsed transforms, kept from frame to frame: most of the desk rests at the
 * same few. Something in motion adds one a frame, so it is emptied when full.
 */
const parsed = new Map<string, Linear>();
const MAX_PARSED = 512;

const parseLinear = (value: string) => {
  let linear = parsed.get(value);
  if (!linear) {
    linear = toLinear(new DOMMatrix(value));
    if (parsed.size >= MAX_PARSED) {
      parsed.clear();
    }
    parsed.set(value, linear);
  }
  return linear;
};

// Rotation and scale of one element, ignoring translation: offsets and blur
// are vectors and lengths, so only the linear part of a transform matters.
// CSS applies the individual `rotate` and `scale` properties before
// `transform`, and Tailwind and Motion use both. Each is read once: a computed
// style writes its value out anew every time, for every ancestor of everything
// lit, and that was the largest cost of a frame with the pointer moving.
const ownLinear = (element: Element, cache: TransformCache): Linear => {
  const { rotate, scale, transform } = transformStyle(element, cache);
  let linear = IDENTITY;
  if (rotate && rotate !== "none") {
    const parts = rotate.split(" ");
    const angle = parts.at(-1);
    if (angle) {
      linear = multiply(linear, parseLinear(`rotate(${angle})`));
    }
  }
  if (scale && scale !== "none") {
    const [x = "1", y = x] = scale.split(" ");
    linear = multiply(linear, { a: Number(x), b: 0, c: 0, d: Number(y) });
  }
  if (transform && transform !== "none" && transform !== IDENTITY_MATRIX) {
    linear = multiply(linear, parseLinear(transform));
  }
  return linear;
};

/** As far up as the page, or the desk that leans on it. */
const flatLinear = (element: Element | null, cache: TransformCache): Linear => {
  if (!element || element === cache.lean?.content) {
    return IDENTITY;
  }
  const cached = cache.linear.get(element);
  if (cached) {
    return cached;
  }
  const linear = multiply(
    flatLinear(element.parentElement, cache),
    ownLinear(element, cache)
  );
  cache.linear.set(element, linear);
  return linear;
};

const clamp = (value: number, most: number) =>
  Math.min(most, Math.max(0, value));

/**
 * Maps a vector in the element's own CSS px to screen px. `cache` memoizes
 * shared ancestors within one frame. The leaning desk is seen in perspective,
 * so there it is as at the element's middle: read off the desk's matrix, all
 * outlines were a few px too large, and every shadow shrank at the click,
 * when the time machine measures the desk flat.
 */
export const screenLinear = (
  element: Element | null,
  cache: TransformCache
): Linear => {
  const linear = flatLinear(element, cache);
  const { lean } = cache;
  if (!(element && lean?.content.contains(element))) {
    return linear;
  }
  const { height, width, x, y } = screenBounds(element, cache);
  const at = {
    x: clamp(x + width / 2, lean.viewport.width),
    y: clamp(y + height / 2, lean.viewport.height),
  };
  return multiply(getPlaneLinear(lean.viewport, lean.lens, at), linear);
};

/**
 * How much larger than at rest the entrance shows an element: its item's
 * wrapper has a transform only while the scene falls. Without this every
 * canvas on the desk was reallocated three times on the way down.
 */
export const getFallScale = (element: Element, cache: TransformCache) => {
  const wrapper = element.closest(".canvas-entrance-item");
  if (!wrapper) {
    return 1;
  }
  const { a, b, c, d } = ownLinear(wrapper, cache);
  return Math.sqrt(Math.abs(a * d - b * c)) || 1;
};
