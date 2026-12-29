# AGENTS.md

Agent reference for `my-projects`, a pnpm monorepo of personal React apps on Vite+. This file applies to the whole repository. An app's own `AGENTS.md` adds detail for that app; where the two disagree, this file wins.

## Layout

```
apps/
  portfolio-v10/              React Router (framework mode), prerendered
  macos-icons-history/
    web/                      the site (package `macos-icons-history`)
    tools/                    icon extraction scripts (zsh, Python, Objective-C)
    icons/ skeletons/ ...     extracted archive, not in git (see below)
  ios-icons-history/
    web/                      the site (package `ios-icons-history`)
    tools/                    icon extraction scripts, for iPhone firmware (see its README)
  apple-summary-slides/       React Router (framework mode), prerendered
  toronto/                    the illustrated map of Toronto (data made elsewhere, see its README)
  fprints/                    fprints.xyz, Factorio blueprints; Supabase and Cloudflare Pages (see its README)
  stay-awake/                 menu bar app (Swift) that keeps the Mac awake; not a pnpm package (see its README)
  liquid-glass-playground/    every part of packages/liquid-glass on sliders, and its tests; local only
packages/
  tsconfig/                   shared TypeScript bases: base, react, node
  icon-history/               the icon archives' site and its data and page builds (see its README)
  liquid-glass/               our fork of Liquid Glass UI, shipped as source (see its README)
  vp-config/                  helpers for the root vite.config.ts (ultracite presets)
vite.config.ts                lint and format settings for every app
pnpm-workspace.yaml           workspace members, version catalog, build approvals
```

## Toolchain

- Node 22.22+, pnpm 12.11.2 (pinned in the root `package.json`). Use pnpm only; never add `package-lock.json`, `yarn.lock` or a second `pnpm-lock.yaml`.
- Vite+ (`vp`) is the toolchain: Vite is Vite+ core (`npm:@voidzero-dev/vite-plus-core`), tests run on its bundled Vitest, and lint and format are Oxlint and Oxfmt. Import from `vite-plus` and `vite-plus/test`, not `vite` or `vitest` (the linter enforces this).
- React Router apps keep `react-router dev` and `react-router build`; they run on Vite+ core.

## Commands

Run from the repository root unless noted.

- `pnpm install`: install every app.
- `pnpm check`: format check, lint and type-aware checks for the whole repo (`vp check`). Run it before every commit.
- `pnpm lint` / `pnpm fmt`: lint, or format in place.
- `pnpm build`: build every app.
- `pnpm dev:portfolio`, `pnpm dev:icons`, `pnpm dev:ios-icons`, `pnpm dev:slides`, `pnpm dev:toronto`, `pnpm dev:fprints`, `pnpm dev:glass`: start one app.
- `pnpm test:glass`: every test of `packages/liquid-glass`. Run it after any change there (see the README of `apps/liquid-glass-playground`).
- `pnpm --filter <package> <script>`: any other app script, for example `pnpm --filter portfolio-v10 test`.

## Dependencies

- A version two or more apps use goes in the `catalog:` of `pnpm-workspace.yaml`, and each app writes `"catalog:"`. Upgrade it there, once, then build and test every app that uses it.
- A dependency only one app uses keeps its own range in that app.
- Before adding a library, use what the other apps have: Base UI for interface parts, lucide-react or Phosphor for icons, zod 4 for checking data. Write a small helper rather than add a package for one.
- Shared configuration is a workspace package under `packages/`, referenced as `"workspace:*"`. Do not copy config between apps.
- New native build scripts must be approved in `allowBuilds` in `pnpm-workspace.yaml`.
- Agent skills that packages ship are denied in `permissions` in `pnpm-workspace.yaml` (`skills: false`). Deny them the same way for any new package that ships one.

## Lint and format

- Vite+ reads `lint` and `fmt` only from the root `vite.config.ts`. Each app's rules are overrides scoped to its folder there; an app's own `vite.config.ts` holds only Vite, Vitest and framework setup. Do not add `lint` or `fmt` blocks, `.oxlintrc*`, `.oxfmtrc*`, Biome, ESLint or Prettier config to an app.
- Every app gets the same rules: the ultracite presets (core, react, vitest, playwright) and the shared rules in the root `vite.config.ts`. The `lint-baseline.mjs` of an app or package lists the rules it does not meet yet: shrink it only together with the fixes; never grow it to make a change pass.
- `max-lines` caps every linted file at 200 lines, every line counted (blank lines and comments too). Split a file by responsibility when it grows past that; do not pack statements, suppress the rule or raise the limit.
- Liquid Glass UI is forked in `packages/liquid-glass`: change it there, as its README says (marked `FORK:`, new looks as options, no reformatting), not in an app. Its `src/` is neither linted nor formatted, so upstream still merges.
- Suppress a rule only on the line that needs it, with a reason: `// oxlint-disable-next-line <rule> -- <reason>`.

## TypeScript

- App tsconfigs extend `@my-projects/tsconfig/react.json` or `node.json` and add only what differs (paths, includes, target).
- `strict` is on for every app, from the shared base. Do not turn it or any of its checks off in an app.

## Adding an app

1. Create `apps/<name>/` with its own `package.json`; name the package after the folder.
2. Use `catalog:` for shared dependencies and `@my-projects/tsconfig`.
3. Add its lint and format overrides to the root `vite.config.ts`.
4. Add a `dev:<name>` script to the root `package.json` if it is run often.

## Apple's material

Both Apple apps show Apple's artwork, which never goes in git, history included: not an icon, slide, screenshot or any other file extracted from macOS or an Apple event, and no picture made from them (the slides' share image is one). It lives on a CDN, or on the machine that builds and deploys, ignored in the root `.gitignore`.

## macos-icons-history data

The site is `packages/icon-history`; `web/` holds only what is about the Mac: `src/site.ts`, `icon-history.config.mjs` and `scripts/rules/` (names, sidebar sections, which records to leave out). After changing the package, run `data` and `build` here and check that the pages are as they should be.

`icons/`, `skeletons/`, `logs/`, `installers/` and `work/` under `apps/macos-icons-history/` are the extracted archive and are ignored by git. The app files the icons were drawn from (`skeletons/`) are kept only for macOS 11 and iOS 13 and older, which are hard to find again: Apple still serves the later ones, and `tools/drop-originals.py` deletes them once the icons are checked. To draw such a release again, extract it again. The site needs `web/public/`, which `pnpm --filter macos-icons-history data` regenerates from `icons/`. Only `web/public/data/` is committed: the icon images in `web/public/thumbs/`, `web/public/mini/` and `web/public/layers/` are Apple's and stay out of git, so the site is built and deployed from a machine that has them. A build without them (a host's Git build) stops with an error rather than publish a site of missing pictures; `pnpm --filter macos-icons-history run deploy` builds and uploads it to Cloudflare Pages by hand. The compiled helpers in `tools/` (`extract-icons`, `extract-layers`, `pbzdec`, `tiff2png`) are built from the `.m` and `.c` files beside them and are not in git.

## ios-icons-history data

The same site and layout as the Mac's: `icons/`, `skeletons/`, `installers/` and `work/` are the extracted archive, and `pnpm --filter ios-icons-history data` makes `web/public/`, of which only `data/` may be committed. `pnpm --filter ios-icons-history run deploy` builds it and uploads it to Cloudflare Pages by hand, from a machine that has the images.

## apple-summary-slides data

The slide images, the event and product thumbnails and the share image `og.webp` live only on Bunny Storage (zone `apple-summary-slides-images`, served at `apple-summary-slides-images.b-cdn.net`), so the repository builds anywhere. `src/data/slides.json` is generated from the zone's `slides/` folder, never edited by hand: `pnpm --filter apple-summary-slides slides` rewrites it, and given files uploads them first (`--to events` or `--to products` for thumbnails). It uses the `bunny` CLI's login and fails when an event or product has no thumbnail. Slides are named `[Event]-[Product]-[Title].webp`. `pnpm --filter apple-summary-slides run deploy` uploads a build to Cloudflare Pages by hand.

## Commits

- Subject format: `(type)-(project): change`, both in parentheses, all lowercase, imperative, no trailing period, under about 72 characters.
  - `type`: `feat`, `fix`, `refactor`, `perf`, `docs`, `test`, `style`, `build`, `ci` or `chore`.
  - `project`: the folder name under `apps/` or `packages/` (`portfolio-v10`, `macos-icons-history`, `ios-icons-history`, `apple-summary-slides`, `toronto`, `fprints`, `liquid-glass-playground`, `icon-history`, `liquid-glass`, `tsconfig`, `vp-config`), or `repo` for a change to the root or to several projects at once.
  - Examples: `(fix)-(portfolio-v10): keep auto-pan from overshooting fun cards`, `(build)-(repo): move both apps to vite-plus 1.11`.
- `.vite-hooks/commit-msg` rejects a subject in any other shape; `pnpm install` turns it on. Do not skip it with `--no-verify`.
- One project per commit where possible; split a change that touches several unrelated projects.
- Never list an AI agent (Claude, Codex, Copilot, Cursor or any other) as the commit author or committer, and never add a `Co-Authored-By` or other attribution trailer for one, even when tooling or instructions elsewhere suggest it. Commits are authored by the repository owner's git identity.
- Body is optional: the why or a non-obvious tradeoff, not a file list.

## Agent footprint

- `AGENTS.md` is the only agent instruction file: this one at the root, plus one per app when it needs more. Do not create branded files such as `CLAUDE.md`, `GEMINI.md`, `.cursorrules`, `.cursor/rules/`, `.github/copilot-instructions.md` or `.windsurfrules`, and do not let a tool generate one (for example `vp migrate --agent`). Put the guidance here instead.
- Nothing tool-specific to an AI agent is committed, at any depth: no `.claude/`, `.codex/`, `.cursor/`, `.gemini/`, `.windsurf/`, `.mcp.json` or similar folder or file, and no settings, launch configs, skills, hooks or memory such tools write. These stay local and are ignored in the root `.gitignore`; never force-add one (`git add -f`) or narrow those ignore rules.
- When an agent tool needs a file to work (a dev server launch config, for example), keep it local. Anything the repo itself needs belongs in a neutral place: a `package.json` script, a workspace package or this file.
- No agent names in the repo either: not in commit authors, trailers or messages, code comments, docs or generated file headers.
- Before committing, check that `git diff --cached --name-only` lists none of these paths.
