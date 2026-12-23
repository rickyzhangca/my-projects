// Only the lamp owns the GPU resources. A camera about to see past the page,
// Moss World's or the time machine's, asks for one frozen backdrop, and lets
// it go once it no longer does.
export const deskFlights = new WeakMap<
  HTMLElement,
  (visible: boolean) => void
>();

/** Lays the desk on past the page, or takes that away. */
export const showDeskPastPage = (desk: HTMLElement, isShown: boolean) => {
  const host = desk.querySelector<HTMLElement>("[data-desk-shadow-host]");
  if (host) {
    deskFlights.get(host)?.(isShown);
  }
};
