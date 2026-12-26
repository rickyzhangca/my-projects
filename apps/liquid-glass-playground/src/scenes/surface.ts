import type { Field } from "@/lab/controls";

/** Which glass a part is made of (GlassSurface): the package's own, or one of upstream's 4.0. */
export const surfaceField = (...more: string[]): Field => ({
  kind: "select",
  options: ["liquid", "hybrid", "frosted", ...more],
  usual: "liquid",
  hint: "Tint, blur and optics are those of liquid; the others have their own.",
});
