// Rebuilds public/ from ../icons, by the rules in icon-history.config.mjs.
import "./write-versions.ts";

// Not a second static import: those would run side by side, and it reads what the first one writes.
await import("@my-projects/icon-history/build/data");
