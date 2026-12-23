/**
 * The share of a lamp step that counts for a surface behind the blur over the
 * desk (an open folder's): a dozen px of the lamp's travel shade it no
 * differently once blurred, and half of a sweep's drawing went on them.
 */
const BLURRED_SHARE = 0.2;

let blur: HTMLElement | null = null;

/** The blur over the desk, once it has fully faded in, or null. */
export const setDeskBlur = (backdrop: HTMLElement | null) => {
  blur = backdrop;
};

const readZ = (element: HTMLElement) => Number(element.style.zIndex) || 0;

/** 1 in plain view, less behind the blur; see `BLURRED_SHARE`. */
export const readBlurShare = (element: HTMLElement) => {
  const desk = blur?.parentElement;
  if (!(blur && desk?.contains(element))) {
    return 1;
  }
  let item = element;
  while (item.parentElement && item.parentElement !== desk) {
    item = item.parentElement;
  }
  return readZ(item) < readZ(blur) ? BLURRED_SHARE : 1;
};
