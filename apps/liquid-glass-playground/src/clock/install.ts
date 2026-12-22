// Imported before anything else: the glass sets itself up as its module loads.
import { clock, installClock } from "@/clock/clock";

const asked = new URLSearchParams(location.search);

installClock();
if (asked.get("clock") === "manual") {
  clock.pause();
}

// `webgl=off`: as a browser without WebGL2, where the kit keeps its CSS look.
if (asked.get("webgl") === "off") {
  const getContext: unknown = Reflect.get(
    HTMLCanvasElement.prototype,
    "getContext"
  );
  const original = (canvas: HTMLCanvasElement, args: unknown[]): unknown =>
    typeof getContext === "function"
      ? Reflect.apply(getContext, canvas, args)
      : null;
  Object.assign(HTMLCanvasElement.prototype, {
    getContext(this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      return kind === "webgl2" ? null : original(this, [kind, ...rest]);
    },
  });
}
