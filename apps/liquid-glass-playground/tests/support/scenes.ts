/** Every scene, and with it every part of the package (scenes.test.ts checks the list). */
export const SCENES = [
  "layer",
  "card",
  "tabs",
  "popup",
  "menu",
  "input",
  "corners",
] as const;

/** The looks the apps use. */
export const SITE = {
  button: { scene: "layer", preset: "Icons site, floating button" },
  submenu: { scene: "card", preset: "Icons site, submenu" },
  tabs: { scene: "tabs", preset: "Icons site, style tabs" },
  darkTabs: { scene: "tabs", preset: "Icons site, dark row" },
  card: { scene: "popup", preset: "Icons site, release card" },
  field: { scene: "input", preset: "Icons site, search field" },
  filter: { scene: "menu", preset: "Icons site, release filter" },
};
