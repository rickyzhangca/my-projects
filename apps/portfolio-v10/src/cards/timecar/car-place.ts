/**
 * Where the visitor has put the car on the desk, as a key that changes when
 * it does: every move between the desk and the car, read off the styles, so
 * that asking on each frame costs no layout.
 */
export const getCarPlace = (button: HTMLElement | null | undefined) => {
  let place = "";
  for (
    let element = button;
    element && !element.classList.contains("canvas-entrance-item");
    element = element.parentElement
  ) {
    place += `${element.style.transform};`;
  }
  return place;
};
