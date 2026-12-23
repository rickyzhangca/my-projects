import type { Linear2D } from "@/lib/lamp/lamp-shadow";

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
  linear: new Map<Element, Linear>(),
  matrices: new Map<string, Linear>(),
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

/** Leave room for shadows that reach on screen while their caster does not. */
const parseLinear = (value: string, cache: TransformCache) => {
  let linear = cache.matrices.get(value);
  if (!linear) {
    linear = toLinear(new DOMMatrix(value));
    cache.matrices.set(value, linear);
  }
  return linear;
};

// Rotation and scale of one element, ignoring translation: offsets and blur
// are vectors and lengths, so only the linear part of a transform matters.
// CSS applies the individual `rotate` and `scale` properties before
// `transform`, and Tailwind and Motion use both.
const ownLinear = (element: Element, cache: TransformCache): Linear => {
  const style = transformStyle(element, cache);
  let linear = IDENTITY;
  if (style.rotate && style.rotate !== "none") {
    const parts = style.rotate.split(" ");
    const angle = parts.at(-1);
    if (angle) {
      linear = multiply(linear, parseLinear(`rotate(${angle})`, cache));
    }
  }
  if (style.scale && style.scale !== "none") {
    const [x = "1", y = x] = style.scale.split(" ");
    linear = multiply(linear, { a: Number(x), b: 0, c: 0, d: Number(y) });
  }
  if (
    style.transform &&
    style.transform !== "none" &&
    style.transform !== IDENTITY_MATRIX
  ) {
    linear = multiply(linear, parseLinear(style.transform, cache));
  }
  return linear;
};

/**
 * Maps a vector in the element's own CSS px to screen px. `cache` memoizes
 * shared ancestors within one frame.
 */
export const screenLinear = (
  element: Element | null,
  cache: TransformCache
): Linear => {
  if (!element) {
    return IDENTITY;
  }
  const cached = cache.linear.get(element);
  if (cached) {
    return cached;
  }
  const linear = multiply(
    screenLinear(element.parentElement, cache),
    ownLinear(element, cache)
  );
  cache.linear.set(element, linear);
  return linear;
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
