import { atom } from "jotai";
import { atomWithStorage } from "jotai/utils";

import {
  countOverrides,
  decodeSettings,
  DEFAULT_SETTINGS,
  getOverrides,
  type PlaygroundSettings,
} from "./playground-settings-codec";

export { DEFAULT_CURSOR_MODE } from "./playground-settings-codec";

const removeSettings = (key: string) => window.localStorage.removeItem(key);

// Restore on mount: the root's cursor attribute must hydrate with its static default.
const settingsAtom = atomWithStorage("playground-settings", DEFAULT_SETTINGS, {
  getItem(key, initialValue) {
    try {
      const raw = window.localStorage.getItem(key);
      return raw === null ? initialValue : decodeSettings(JSON.parse(raw));
    } catch (error) {
      if (!(error instanceof DOMException || error instanceof SyntaxError)) {
        throw error;
      }
      console.warn("Could not read Playground settings", error);
      return initialValue;
    }
  },
  removeItem: removeSettings,
  setItem(key, value) {
    const overrides = getOverrides(value);
    try {
      if (countOverrides(overrides) === 0) {
        removeSettings(key);
      } else {
        window.localStorage.setItem(key, JSON.stringify(overrides));
      }
    } catch (error) {
      if (!(error instanceof DOMException)) {
        throw error;
      }
      console.warn("Could not save Playground settings", error);
    }
  },
});

const settingAtom = <K extends keyof PlaygroundSettings>(key: K) =>
  atom(
    (get) => get(settingsAtom)[key],
    (
      get,
      set,
      update:
        | PlaygroundSettings[K]
        | ((current: PlaygroundSettings[K]) => PlaygroundSettings[K])
    ) => {
      const settings = get(settingsAtom);
      const current = settings[key];
      const next = typeof update === "function" ? update(current) : update;
      if (next !== current) {
        set(settingsAtom, { ...settings, [key]: next });
      }
    }
  );

export const cursorModeAtom = settingAtom("cursorMode");
export const deskBackgroundAtom = settingAtom("deskBackground");
export const lampConfigAtom = settingAtom("lamp");
export const paperPlaneVariantAtom = settingAtom("plane");
export const renderOverlaysAtom = settingAtom("overlays");
export const renderPassAtom = settingAtom("shading");

/** Saved differences from the defaults, per group. */
export const playgroundOverridesAtom = atom((get) =>
  getOverrides(get(settingsAtom))
);
