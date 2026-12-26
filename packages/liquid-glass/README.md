# Liquid Glass

The repository's own fork of [Liquid Glass UI](https://liquidglass.onemorethink.dev/) (`bilalgursen/liquid-glass`, MIT, see `LICENSE`): the glass the apps draw their controls, menus and cards with. It holds only the files an app uses; copy another over from upstream when one is needed, at the commit in `package.json`.

`macos-icons-history` and `portfolio-v10` use it.

## Using it

```tsx
import { GlassLayer } from "@my-projects/liquid-glass/glass-layer";
```

```css
@import "tailwindcss";
@import "@my-projects/liquid-glass/styles.css"; /* the kit's class names, for Tailwind */
```

It ships as source: the app's own build compiles it. A new file needs a line in `exports`.

## Changing it

- Change the source here rather than copying a file into an app. Mark each change with a `FORK:` comment, and list it at the top of the file.
- A change to the look or the motion is an option that is off by default, so no app changes by surprise. The exceptions are the bend, which is ours by default, and the surface, which stays `liquid` (see below). Fixes apply to every app.
- Try it in the playground (`pnpm dev:glass`) and run its tests (`pnpm test:glass`); `apps/liquid-glass-playground/README.md` has the steps. A new option gets a control there.
- Keep upstream's code style, and do not reformat, rename or move what you are not changing: `src/` is neither linted nor formatted, and files may be long, so that upstream's changes still merge.

What the fork adds so far:

- The glass is `liquid` unless told otherwise, as it was before upstream's 4.0: there it is `hybrid`, a card's is `frosted`, and a button group is clear. `surface="hybrid"`, `"frosted"` or, for a card or a layer, `"clear"` asks for another, and `GlassSurfaceProvider` (`glass-surface.tsx`) does for everything inside it. Beside `liquid` controls, what opens keeps its thin line in place of a card's frame (`morph.card.frame`), and glass covers no more over text unless it has `coverText`.
- The rim of `frosted` and `hybrid` glass gathers the colours around it in a fan of five points, so one bright thing far off draws no bands along it (from `unzoid/liquid-glass`).
- All glass bends as a rounded bezel by default, with the numbers in `glass-bezel.ts`: layers and fields, cards, popups with their controls, and the lens of tabs. Upstream's own bends are still there and tested: `optics.bendMode` `"edge"` (a layer's or a field's) or `"radial"` (a card's), and `bezel: false` for a lens, `morph.card` and `morph.controlOptics`. An app moving here from upstream or from a copy of its own changes its look unless it asks for them.
- `GlassLens`, and `GlassTabs` through `lens`: `even`, `light` and `stretch` (it gives as it moves, `glass-flex.ts`). Pictures show in the lens, it is measured rightly inside a popover that opens scaled, and it lands once.
- `GlassLayer`, and `GlassCard`, through `optics.shadowAdapt`, and popups through `morph.shadowAdapt`: the shadow follows what is under the glass (`glass-cast.ts`).
- Corners: glass takes the curve of its host's corners, not only their radius (`corner-shape: superellipse(k)`, `glass-corner.ts`), and pictures of the page show it. Without `corner-shape`, corners are circles as upstream's.
- From `portfolio-v10`: pictures of the page walk into `data-glass-overflow` boxes, `reflection.live` updates every frame, the lens lands on a translucent highlight's shown colour and follows a day/night change, `GlassTabs` takes `labelClassNames`, a `GlassBadge` at `speed={0}` holds still, `RangeSlider` takes `trackColor`, the controls' tracks are translucent and the wave keeps its screens' alpha.
- Pace: `live` surroundings go straight to their new picture instead of being read back and faded, surroundings are not read back while the page turns its colours, by glass that mounts meanwhile either (they are faded to, unread), nor the first time, whether a canvas or an image on the page may be read is asked without reading it back, and `data-glass-still` on an element keeps the glass in it as it is (put it on what is fading out). `prepareGlassEngine()` compiles the shader ahead in the background and has the GPU make it ready: await it before the first glass mounts, or a first visit's page stands still for some 300ms while it is made. `refuseGlassEngine()`, called before the first glass mounts, leaves the page with the plain CSS look, as without WebGL2.
- `useGlassPopup({ morph })`: `GlassMorphTune`, one popup's own motion, corners, frost and optics. An element marked `data-glass-hero` grows out of the control into its place.

## Following upstream

```bash
pnpm --filter @my-projects/liquid-glass upstream --diff
```

shows what we changed. To bring in a newer release (`main`, or a tag or commit given after it), as a three-way merge of each file:

```bash
pnpm --filter @my-projects/liquid-glass upstream
```

Settle any conflicts left in the files, run `pnpm test:glass`, then build and look at every app that uses the package.
