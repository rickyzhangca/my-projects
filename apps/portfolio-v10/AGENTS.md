# AGENTS.md

Agent reference for `portfolio-v10`, Ricky Zhang's portfolio: a desk you pan around, lit by a lamp, with folders, papers and toys on it. The root [AGENTS.md](../../AGENTS.md) holds the toolchain, dependency, lint, TypeScript and commit rules for every app. This file is the map: where things are, the rules that hold everywhere, and which document to read before touching a feature.

React Router (framework mode, prerendered, no server) on Vite+; Tailwind CSS v4; Jotai; Motion; WebGPU and WebGL drawing. It continues portfolio-v9's `next` branch (tag `v10-start`); v9 lives at `https://v9.rickyzhang.me`.

## Read before you change

The documents record what was tried, measured and rejected, so that nobody pays for it twice. Read the one for the feature first, at least its `Current state` section or first headings, and update it in the same change.

| Changing | Read |
| --- | --- |
| Canvas, folders, papers, dragging, touch, phones, the entrance, images | [docs/canvas.md](docs/canvas.md) |
| Toolbar, colour scheme control, lamp playground, any glass | [docs/canvas-controls.md](docs/canvas-controls.md) |
| Desk lamp, lit surfaces, shadows, day and night, WebGPU on the desk | [docs/desk-lamp.md](docs/desk-lamp.md) |
| Moss World, the paper plane | [docs/moss-world.md](docs/moss-world.md) |
| The toy car: charge, departure, return, fire, steam | [docs/timecar.md](docs/timecar.md) |
| The time machine and its archived versions | [docs/time-machine.md](docs/time-machine.md) |
| ID-9 | [docs/id9.md](docs/id9.md) |
| Swag bag | [docs/swag.md](docs/swag.md), and `agents/skills/add-swag-item/SKILL.md` to add a sticker |
| Street map, `/toronto` | [docs/streetmap.md](docs/streetmap.md) |
| Routes, articles, readers, SEO, fonts, deployment, the edge worker | [docs/site.md](docs/site.md) |
| Any picture baked with Blender or a script | [docs/baking.md](docs/baking.md) |
| Browser, visual or performance tests, budgets, shader checks | [docs/testing.md](docs/testing.md) |

## Where things are

Dependencies point down this list: a folder imports from those below it, and `lib` only from `lib` and `types`.

| Folder | Holds |
| --- | --- |
| `src/router/` | Routes, the document, the persistent session around the canvas. `root-canvas.tsx` loads `src/app-desktop.tsx` or `src/app-compact.tsx` |
| `src/scenes/` | What lies on the desk and where; `data/` is the content |
| `src/cards/<kind>/` | One folder per kind of card; `registry.ts` names the kinds, `render-card.tsx` draws them (see `src/cards/README.md`) |
| `src/components/canvas/` | The canvas and its items; `controls/` the toolbar, `playground/` the lamp console |
| `src/components/groups/` | Folders, stacks and collections of cards: `card-group/`, `swag/`, `fun-project/` |
| `src/components/lighting/` | WebGPU on the desk, a folder per thing drawn (`desk`, `folder`, `paper`, `plane`, `badge`, `car`, `id1`, `map`), and what they share: `lamp` (the light and its state), `rig` (light rig and shadow receivers, as uniforms and WGSL), `surface` (the redraw queue and measuring), `gpu` (device and pipelines), `render-lab` |
| `src/components/moss-world/` | Moss World: `renderer/`, `shaders/`, `dock/`, `screen/`, `sweep/` |
| `src/components/time-machine/` | The time machine: `room/`, `frame/`, `desk/`, `journey/` (the car's trip) |
| `src/components/documents/`, `articles/`, `resume/`, `about/` | The readers and what they show |
| `src/hooks/` | Shared hooks; `canvas/` and `draggable/` are the canvas's |
| `src/context/` | Jotai atoms and React contexts |
| `src/lib/` | Pure logic with no DOM components, in folders by subject. General helpers sit at its root: `math.ts`, `utils.ts`, `space.ts` |
| `src/types/` | Types several layers share |
| `src/styles/`, `src/index.css` | Tokens and the CSS Tailwind cannot express |
| `src/content/` | Articles; `generated/` is written by `pnpm content:generate`, never by hand |
| `tools/`, `scripts/` | Content, build and bake tooling, run by Node, Python or Blender; `scripts/` checks a build |
| `e2e/`, `e2e/visual/`, `perf/` | Browser specs, screenshots, measurements |

A test sits beside its file as `*.test.ts(x)`. `src/*` is `@/*`, except in files that `tools/`, `e2e/` or `perf/` import: those use relative paths, with the extension when Node runs them.

## Commands

| Task | Command |
| --- | --- |
| Install, run | `pnpm install`, `pnpm dev` |
| Types | `pnpm exec tsc -b` |
| Unit tests: all, some, by name | `pnpm test`, `pnpm exec vp test run src/lib/moss`, `... -t "name"` |
| Shaders | `pnpm shader:check` (`--gpu` to validate on this machine) |
| Lint and format | `pnpm check` at the repository root |
| Build and preview | `pnpm build`, `pnpm preview` |
| JavaScript budgets | `pnpm check:bundle`, after a build |
| Browser specs | `pnpm build && pnpm test:e2e [file] [--project=desktop]` |
| Screenshots: compare, retake | `pnpm visual:check --grep <area>`, `pnpm visual:update` |
| Everything | `pnpm verify` |

Generate content (`pnpm content:generate`) before calling `vp test` or `tsc` in a fresh checkout. `pnpm lint:write` also rewrites code; read its diff.

## Verifying a change

There is no CI: these checks are the only ones.

1. While iterating: types, the tests of what you touched, and `pnpm visual:check --grep <area>`. The committed shots are the reference; nothing to capture first.
2. At the end: `pnpm verify`. Then read `test-results/visual-summary.md`: every `changed` state should be one the change was meant to move. Open its diff image and say what moved. A `changed` state you did not intend is a regression; an `error` state is broken behaviour or a spec to update.
3. A refactor or optimisation ends with `all N states unchanged` and green specs. Never update references, loosen thresholds, raise a budget or delete a state to get there. When every change is intended, `pnpm visual:update` and commit the new shots with it.
4. New behaviour gets a spec in `e2e/`, and a new look a state in `e2e/visual/`, in the same change.
5. Motion and light are judged by eye: film the interaction, frame by frame where it looks wrong, before calling it done.

## Rules that hold everywhere

Structure (`tools/structure.test.ts` checks the first four):

- A folder holds at most 45 files directly. Group by subject before it grows past that, in a folder named for the thing, not for the kind of file.
- `lib` imports only `lib`, `types` and assets.
- Export only what another file imports. Code only its own test uses is dead: delete both.
- Paths named in `AGENTS.md` and `docs/` exist.
- Use the helper that exists before writing one: `clamp`, `mix` and `smoothstep` are in `src/lib/math.ts`, class names go through `tw(...)` in `src/lib/utils.ts`.
- Pull logic out of components into pure functions in `lib`, and test those; the drawing itself is covered by the visual suite.

React and state:

- React Compiler runs on everything. Leave its few `use no memo` files as they are ([docs/canvas.md](docs/canvas.md)).
- What moves every frame (camera, lamp, drags, flights) lives in refs, motion values and one `requestAnimationFrame` loop per feature, never in React state. A loop stops when nothing moves.
- Reducers are immutable, and return the same state for a no-op. Canvas state contracts are in `src/types/canvas.ts`.
- Keep `src/components/error-boundary.tsx` working: a failed effect or renderer falls back to the DOM look, it does not take the page down.

First load:

- Anything the first view does not need is a dynamic import, warmed on hover, focus or idle. Keep readers, scenes and the time machine out of the root's static graph; `pnpm check:bundle` holds the budgets.
- Compile shaders and pipelines asynchronously; a synchronous compile freezes the page.

Look and feel:

- Quality never depends on a measured frame rate. Make the one level cheaper instead.
- Materials stay calm: no conspicuous reflections, and nothing that changes sharply on hover.
- Day and night cross-fade as one continuous change of light, never through black.
- No new visible interface element (a dot, badge, label) and no reordering of content unless it was asked for.
- Accents use Tailwind's `blue-*`, never `sky-*`. Interface copy joins parts with commas, never a middle dot.
- Tailwind utilities and existing tokens first; inline styles only for values computed at run time.

Accessibility:

- `aria-label` on icon-only buttons, `type="button"` on every button that does not submit, semantic headings kept in refactors, and everything reachable by keyboard.
- The site shows no focus ring anywhere: `src/styles/base.css` clears them on purpose. Do not add focus rings or outlines.
- Reduced motion has its own path in every animation.
