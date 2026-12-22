// `window.glassLab`, what a test (or the console) drives the playground with. It stands by itself,
// with no import, so the tests can read it from outside the app.
type Values = Readonly<Record<string, boolean | number | string>>;

export interface GlassLab {
  clock: {
    setSpeed: (speed: number) => void;
    pause: () => void;
    play: () => void;
    /** Moves a paused clock on by about this many ms, a frame at a time. */
    advance: (ms: number) => Promise<void>;
    /** Whether anything asks for the next frame. */
    busy: () => boolean;
    /** How many frames something was drawn on. */
    frames: () => number;
  };
  /** Sets what the scene is given, in place of what it had. */
  setValues: (values: Values) => void;
  scenes: { id: string; presets: { name: string; values: Values }[] }[];
}

declare global {
  interface Window {
    glassLab: GlassLab;
  }
}
