# Baked assets

Read before regenerating a picture under `src/assets/`. These are run by hand, never by the build; most need Blender.

## Manifests and checks

- Bake manifests: every Blender bake writes `<asset>.bake.json` beside each picture (hash, size, encoding, channels, frame and lights, and the constants the app repeats), from the one table in `tools/blender/bake_registry.py` through `tools/blender/bake_common.py` (shared PNG/WebP encoding, header reading, source lookup).
  - `tools/check-bakes.test.ts` (part of `pnpm test`) fails when a picture is not the one baked, its bake script is gone, or a shared constant drifted (`CURL_MAP_MARGIN`, `FOLD_CELL`, `ID1_WALL`, ...). After changing a registry entry, or to adopt a picture without rebaking, run `python3 tools/blender/bake_manifests.py` (no Blender needed).
  - A new bake adds its assets to the registry and ends with `bake_common.write_manifests(__file__)`. Source models (the iPad's USDZ in `ipad-pro-pre-2025/`, Moss's GeoMoss) are found in `$BAKE_SOURCES`, default `~/Downloads`, through `bake_common.source_path`. A `.mesh` asset is geometry: its manifest has a hash but no size.
- Cycles vs WebGPU: `pnpm compare:bakes` (needs Blender) renders the desk laminate under one low point light in Cycles (`tools/blender/compare-laminate.py`, the tile's slopes as a real normal map) and with the app's own `desk-shadow-shader.wgsl` in headless Chromium, same camera and light, and reports correlation and PSNR of the relief; it exits 1 below `--min-correlation` (0.98). A flipped axis or wrong encoding scale shows as a correlation near -1 or far from 1; it measured 1.0000 and 62.8 dB when added. `--light x,y,z` (screen px over the 512px tile) moves the light. `tools/compare-bakes.ts` and its page script are type-checked with the DOM in `tsconfig.browser-tests.json`.

## Desk, folders, paper and swag

- White Oak: download the `Diffuse`, `nor_gl` and `Rough` 4k JPEGs from `https://api.polyhaven.com/files/oak_veneer_04` into `$BAKE_SOURCES` as `Diffuse.jpg`, `nor_gl.jpg` and `Rough.jpg`. Run `blender -b --factory-startup --python tools/blender/desk-oak-bake.py`, keep `src/assets/desk/white-oak.webp` and `oak-fibres.webp` with both manifests and check the relief with `pnpm compare:bakes --oak`.
  - To regenerate the direction map alone from the packed stock, run `blender -b --factory-startup --python tools/blender/oak_fibres.py`. Render the two-light-position Cycles proof with `blender -b --factory-startup --python tools/blender/oak-studio.py -- --out /tmp/oak-studio`. Append `--room` to bake `oak-room.webp` and its manifest instead. Never preload any of the three maps with Laminate.
- Rebake the company folders' logo processes after changing a logo SVG or its `logoFinish`: `blender -b --factory-startup --python tools/blender/folder-logo-bake.py` (~16s; needs `rsvg-convert` and `cwebp`; `-- --only github,mintlify` for just those two). Keep depths in sync with `LOGO_FINISHES` and GitHub's circular die aligned with its SVG. Commit the `src/assets/logos/*-relief.webp` it writes.
- Rebake the cloth-settled paper curls and their contact shadow after changing `tools/blender/paper-curl-bake.py`: `blender -b --factory-startup --python tools/blender/paper-curl-bake.py` (~25s; needs `cwebp`). Keep its `MARGIN` in step with `CURL_MAP_MARGIN` in `paper-shader.wgsl` and commit `src/assets/paper/paper-curl.webp`.
- Rebake the swag bag's sealing marks (seal puckers, jaw groove and bead, doubled corners, window step: `src/assets/swag/bag-process.webp`, added to the film's height in `swag-bag-shader.ts`): `blender -b --factory-startup --python tools/blender/swag-bag-process-bake.py` (~35s); keep its bag constants in step with `src/lib/swag/swag-bag-constants.ts`.
- Rebuild packed sticker previews after changing the `isTextFree` list or its images: `node scripts/generate-swag-atlas.mjs` (Playwright Chromium and `cwebp`). Commit `src/assets/swag/bag-atlas.ts` and both `bag-atlas*.webp` sheets together. This is a manual bake, not part of content generation.

## Timecar

- The timecar render harness keeps its import map in `tools/render-timecar.html` and its scene, passes and image encoding in `tools/render-timecar-*.js`; `tools/render-timecar.ts` serves those modules alongside the model.
- The timecar bake fixes the source model's dark steel reflectance, metallic interior and black window transmission in `tools/render-timecar-scene.js`. Preserve these material corrections when rebaking; see `docs/timecar.md`.

## Time machine captures

- Capture historical v9 for the time machine: `node tools/capture-time-machine.ts v9` (`TIME_MACHINE_V9` overrides its URL for a local or preview build).
