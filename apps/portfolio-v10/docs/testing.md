# Testing and measuring

Read before adding or changing browser, visual or performance tests, or when one fails.

## Unit tests

- Unit coverage includes the Canvas and group integration surfaces.
- Async-layout assertions must check eventual geometry, not assume a quiet sample means lazy media has finished loading.

## Browser specs

- Browser specs live in `e2e/`; Vitest runs colocated `src/**/*.test.{ts,tsx}` and `tools/**/*.test.ts`, not browser/performance specs. Measure frame time and media transfer separately before adding virtualization.
- Browser specs run on one worker (`pnpm verify`): parallel browsers drop animation sampling to a few frames per second and the mid-motion specs then fail at random. WebKit and Firefox under load draw only ~4 frames per paper projection, so assertions that need a mid-motion frame (or a pointer aimed at a moving card) run on Chromium only; per-frame geometry checks run everywhere. Pull pre-recorded frame data from the `paper-projection-frames` trace attachment before loosening a check.
- `waitForCanvasEntrance` waits up to 15s: without a GPU, headless Chromium draws WebGL in software and the swag bag's first frames hold the main thread for ~3s, so the entrance ends ~5s after load.
- WebKit iPhone emulation does not support Playwright mouse-wheel injection; wheel-dependent scenarios are explicitly skipped there, and CDP touch cancellation is Chromium-only. Device emulation is not a substitute for real iPhone/Safari gestures, backgrounding and GPU testing.
- Phone and gesture coverage is `e2e/touch.spec.ts`: it runs on the `touch` and `webkit-iphone` projects only, and its CDP swipe cases are Chromium-only. Keep the test that taps must not surface mouse presses; it fails when the echo guard is removed.
- Development initialization regression: `PW_DEV=1 pnpm test:e2e e2e/canvas-origin.spec.ts --project=desktop`. Run it against `webkit-desktop` and `firefox-desktop` too after touching startup. The dev-server mode requires port 4173 to be free. Vite scans the root and both lazy canvas entries up front so cold dependency discovery does not reload the scene during hydration.

## Visual regression

- There is no CI: every check runs on this machine. Visual regression: every state's screenshot and accessibility snapshot (`.aria.yml`: roles, names, text, states) are committed under `e2e/visual/__snapshots__/<spec>/`.
  - `pnpm visual:check` builds and compares the working tree with them; `pnpm visual:update` builds and retakes only the states that differ (`--update-snapshots=changed`) or have no shot yet, so the diff of a commit shows exactly what moved.
  - Keep to `visual:update` rather than `--update-snapshots=all`: an update compares first and writes what it compared, while `all` waits for two identical frames and can keep a different, equally stable rendering (a glass sticker note did, and every later check then failed).
  - Both take Playwright arguments to narrow the run (`pnpm visual:check --grep swag`), and `pnpm visual:report` opens the HTML report with side-by-side diffs. A full run is ~4 minutes on one worker; narrow it while iterating.
  - The shots describe macOS with the lockfile's Chromium and this machine's GPU (the lamp states): after an OS, Chromium, font or machine change, check that the differences are rendering only and retake them. Visual runs use port 4175 and never reuse a server.
- Both assertions are soft, so a changed state reports each difference. `e2e/visual/summary-reporter.ts` ends every visual run with one line per state (`unchanged`, `changed` with its pixel count, tree diff and diff images, `missing`, or `error` when the state could not be reached, which is a broken spec or a behavioural change) and writes `test-results/visual-summary.{md,json}`.
- Visual tests wait for the local fonts, seed content ordering before app modules, and wait for assets plus JS-driven motion, and for every on-screen swag bag to leave `data-swag-bag="pending"` (its CSS stand-in lays the pile out differently from the WebGL bag).
  - The seed is one `Math.random` stream per script bundle (`e2e/fixtures.ts`, keyed by the chunk's name without its hash): with one shared stream, a draw in the page's inline script or `entry.client` that landed before or after `app-desktop` loaded shifted the swag shuffle, and `canvas-initial` alternated between two sticker piles.
  - States: `canvas.spec.ts` (desktop: initial canvas, every company stack, swag and writing expanded, Moss World, an article reader, About, Resume, the unfolded street map; invariants that must land on `canvas-initial` exactly: closing an opened stack, and reduced motion), `interactions.spec.ts` (desktop, during and after interactions: the pointer resting on a folder, a stack, the swag bag, the paper plane and an ID-9 paddle, a paddle held down, a sticker's note in the swag collection, an article card lifting in the open folder), `opened-items.spec.ts` (desktop, inside what was opened: the reader scrolled to the article's end, Moss World's next and last project, the time machine opening a version (the archive hosts answer with a fixed placeholder page) and stepping one version back, a stack dragged across the desk), `overview.spec.ts` (a 3000px screen: the whole desk, the time machine), `pages.spec.ts` (standalone EN/CN article, the animated EN→CN switch, which must match the static CN page's reference exactly, 404), `phone.spec.ts` (`visual-phone`, Pixel 7: compact desk, stack, folder, an article opened from the folder, About, Resume, article page), `lamp.spec.ts` (`visual-lamp`, drawn by this machine's GPU; light and dark: lit desk, GitHub, writing, swag, article reader, playground) and `lamp-passes.spec.ts` (`visual-lamp`, by day: the cursor variants, the clay, normals, albedo, occlusion and height passes and the shadow-proxy and light-rig overlays).
  - Not captured, on purpose: the ID-9 `COPIED` readout (900ms), the Redraws overlay (it flashes per frame), WebGPU Moss World and its flight, and anything mid-animation, which the behavioural specs check as geometry. A state that shares another's reference must live in the same spec file, since references are stored per file.
  - Thresholds: 0.01 colour distance for DOM states (catches a 3/255 shift of the desk background; Playwright's 0.2 default missed it), 0.2 for the GPU-drawn lamp states, whose output varies by up to ~10k pixels at 0.01 between runs of one build.
  - One state has a pixel allowance: the swag bag unzipping under the pointer (`maxDiffPixels: 100`), whose film and pile are a live simulation stepped by frame timing (8 px seen between runs; unzipping itself moves ~9,600). Any other allowance needs the same evidence and a comment.
  - Retake shots only for changes you meant (`pnpm visual:update`), after looking at each diff; never retake them or widen tolerances to hide a regression.

## `pnpm verify` and budgets

- `pnpm verify` runs everything a change should pass, keeps going past failures and ends with one table: format, lint, unit tests, build, Chromium desktop + touch browser specs (`--all-browsers` adds WebKit and Firefox, `--skip-browser` leaves them out: ~8 minutes on one worker), then the visual check against the committed shots (last, because each Playwright run clears `test-results/`; `--skip-visual` leaves it out). Its browser specs set `PW_FRESH_SERVER=1`, which refuses a server already on port 4173, so a stale preview or dev server cannot stand in for the build.
- Initial JavaScript budget: `pnpm build && pnpm check:bundle`. `pnpm verify` checks the same budgets after building.
- Per-route JS budgets follow static imports in `dist/client/.vite/manifest.json`: Desktop home 990 KB raw / 330 KB gzip, Compact home 900 / 300, Article 500 / 170, Not found 950 / 300. Home includes the chosen lazy canvas entry; the prerender preloads only its shared dependencies. Article bodies, highlighter grammars and media remain excluded. Do not raise a budget to hide a regression.

## Performance

- Interaction performance report: `pnpm test:perf` (builds production assets, then runs three repetitions on a separate preview port, 4174)
- Performance options: `PERF_REPETITIONS=1 pnpm test:perf` for a smoke run; `PERF_CPU_THROTTLE_RATE=4 pnpm test:perf` for CPU-only throttling, not physical-device emulation. Run serially without competing browser/build workloads.
- Uncapped WebGPU desk-lamp benchmark & PSNR check: `pnpm build && pnpm test:perf:lamp` (runs Chromium with `--disable-frame-rate-limit --disable-gpu-vsync` on port 4176 so the GPU stays clocked up; supports `BENCH_WIDTH`/`BENCH_HEIGHT`/`BENCH_DPR` and `--save-baseline <dir>` / `--compare <dir>`)
- The isolated performance suite lives in `perf/`, with JSON and text reports in ignored `perf/results/`. It retains real animations and reports observed interaction signals, RAF intervals, long frames, network transfer, and DOM/heap trends. These are lab measurements, not INP, display FPS, or proof of memory leaks. Reports do not impose hard timing gates, and no instrumentation is included in production.
- Browser test and performance tooling is type-checked by `pnpm build` through `tsconfig.browser-tests.json`.

## Shaders and Render Lab

- Render Lab: `pnpm shader:check` (part of `pnpm verify`) resolves desk and Moss imports, reports production sizes and checks binding layouts. `pnpm shader:check --gpu` requires a native adapter and validates both variants. Use `?shader` for WGSL entries or `?receiver` for the seven lit receivers, which also export their uniform sizes and offsets in floats. Keep `vgpu/node` out of the browser.
  - `pnpm render:liquid --frame 32` checks a deterministic pour; `pnpm render:material` and `pnpm render:material --oak` compare four light positions in Node and Chromium (require `dwebp`, `cwebp` and Playwright). `pnpm build && pnpm profile:gpu` captures per-pass statistics in `perf/results/gpu-profile-latest.json` on port 4176. Run separately from `test:perf:lamp`; instrumentation affects timing.
  - See [desk-lamp.md](desk-lamp.md).
