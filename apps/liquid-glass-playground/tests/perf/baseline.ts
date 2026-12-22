// Keeps the build there is now, for `perf` to measure later ones against.
import { cpSync, rmSync } from "node:fs";

const at = (name: string) => new URL(`../../${name}`, import.meta.url);

rmSync(at("dist-baseline"), { recursive: true, force: true });
cpSync(at("dist"), at("dist-baseline"), { recursive: true });
console.log("Kept this build in dist-baseline.");
