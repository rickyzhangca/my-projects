// Where the map's data is served from (the site's own origin unless set at build time).
export const DEFAULT_DATA_BASE = import.meta.env.VITE_DATA_BASE ?? "/";
const DEV_SOURCE_KEY = "tiny-toronto:dev-source";

export const initialDataBase = (): string => {
  if (!import.meta.env.DEV) {
    return DEFAULT_DATA_BASE;
  }
  try {
    const stored = localStorage.getItem(DEV_SOURCE_KEY);
    return stored === null || stored === "" ? DEFAULT_DATA_BASE : stored;
  } catch {
    return DEFAULT_DATA_BASE;
  }
};

export const forgetDataBase = () => {
  try {
    localStorage.removeItem(DEV_SOURCE_KEY);
  } catch {
    // Ignore storage errors
  }
};

export const storeDataBase = (base: string) => {
  try {
    localStorage.setItem(DEV_SOURCE_KEY, base);
  } catch {
    // Ignore storage errors
  }
};
