# Liquid Glass playground

Every part of `packages/liquid-glass`, alone, over things that are hard for glass, with all its numbers on sliders. The same scenes are what the automatic tests go through. It runs on your machine only and is not deployed.

```bash
pnpm dev:glass
```

opens it at <http://localhost:5180>. For a phone on the same network, `pnpm dev:glass --host`.

## By hand

- **Scene, backdrop, preset.** A preset is a look an app uses. The icons site's are copies of the values in its code: change them in `src/scenes/` when the site's change.
- **Controls.** A name in blue is set; click it to give it back to the package. What is not set is not passed, so the package's own default shows.
- **Surface.** What the glass is made of: `liquid` (what the apps have), or `hybrid`, `frosted` and, for a card or a layer, `clear`. **Compare** puts `liquid` beside it.
- **Clock.** Plays all motion at 1×, 0.25× or 0.1×, or one frame at a time: press "+1" with a popup half open. Under it: whether the glass is drawing (at rest it must not be) and how strong a shadow that adapts is.
- **Compare** puts the package's defaults beside what you have set. **No WebGL** shows what a browser without WebGL2 gets.
- **Copy props** gives what you have set as code. **Copy link** gives the address of exactly what you see: everything is in it.

## Automatic tests

```bash
pnpm test:glass
```

runs them all, in about two minutes. Alone, with `pnpm --filter liquid-glass-playground <script>`:

| Script | What it checks |
| --- | --- |
| `test:unit` | The arithmetic: corners, the lens's stretch, the playground's own controls. |
| `test:e2e` | In Chrome and WebKit (Safari's engine). Every scene comes to rest and shows what a fresh drawing would; glass has its host's corners; the lens lands without a flash; popups open, close and turn back half way; reduced motion; no WebGL2; no error in the console. |
| `test:visual` | In Chrome: each look, and the motion at fixed moments, against the pictures in `tests/visual/__snapshots__/`. |
| `perf` | Frames missed on a processor slowed to a quarter. Not part of `test`: run it with nothing else going on. |

The tests stop the clock and move it on themselves (`src/clock/`), so a frame 200 ms into a motion is the same frame in every run. `test:report` opens the last report, with the difference drawn for each picture that changed.

The pictures describe one Mac and its Chrome. After an update of macOS or Chrome a few may differ with no change of ours: look at the report, then retake them.

## Changing the glass

1. For a change that may cost frames: `perf:baseline` first, which keeps the build there is now.
2. Change `packages/liquid-glass/src`. The dev server shows it at once.
3. `pnpm test:glass`. A picture that differs is either a mistake or what you meant: look in `test:report`.
4. What you meant: `test:visual:update` retakes the pictures that changed.
5. `perf` measures the two builds in turns, in about a minute. The same build against itself differs by up to half a point of late frames: less than that is nothing.

A new option gets a control in its scene, and a new part of the package a scene in `src/scenes/index.ts` and its name in `tests/support/scenes.ts`.

## Following upstream

Run the package's `upstream` script (see its README), then steps 3 to 5 above: what upstream changed shows as pictures that differ, and what it broke of ours as tests that fail. Then look at the apps themselves; the tests here know nothing of their pages.
