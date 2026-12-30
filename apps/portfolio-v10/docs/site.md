# Articles, static pages and deployment

Read before changing routes, articles, the readers, SEO, fonts or how the site is built and served (`src/router/`, `src/components/articles/`, `src/components/documents/`, `src/content/`, `tools/`, `edge/`).

## Routes and prerendering

- React Router Framework Mode uses Vite with `ssr: false`; published articles are prerendered as static HTML.
- Writing is accessed from its canvas folder; there is no `/writing` index page. Article and error-page return links point to `/`.
- Keep heavy reader content and canvas scenes out of the root's static import graph. The root renders a hydration-safe canvas placeholder.
- Article clientLoader prepares the browser MDX module before navigation commits; the server loader prepares static rendering separately. Reuse resolved modules synchronously so a Suspense fallback cannot replace the card's body during shared layout motion.
- `src/router/entry.server.tsx` always awaits `allReady` and sets `progressiveChunkSize` to infinity. The default entry waits only for bot user agents, and React outlines completed boundaries above ~12 KB, so long articles were prerendered as a hidden streamed segment behind "Loading article…". `verify-build` fails if a `<template id="B:` boundary reappears.
- `tools/finalize-build.ts` normalizes Router's HTML filenames for clean URLs. `tools/verify-build.ts` checks actual rendered bodies, section IDs, language, deployed assets, sitemap, share PNG dimensions and 404 output.
- The retired project cards, their Markdown renderer and Shiki are not shipped. `tools/verify-build.ts` checks the build for legacy chunks. Articles use MDX and About uses `simple-markdown.ts`; neither depends on Shiki.

## Writing articles

- Add articles by adding a directory; keep localized titles consistent with available MDX files.
- Use h2-h6 inside MDX; ArticleSheet supplies the h1. Imports of local images preserve dimensions and use Vite hashing.
- Content generation validates metadata/MDX, creates Unicode heading IDs and bounded previews, and excludes drafts from client loaders, sitemap and share images.
- Heading metadata remains in Node validation only; client article metadata (`src/content/generated/catalogue.ts`, loaded by every route) contains titles, dates and reading times. Bounded card previews and their image imports are generated separately in `src/content/generated/previews.ts`, imported only by the canvas article card, so article and 404 pages do not download them.
- Development watches article changes. `pnpm test` and `pnpm coverage` generate content before running Vitest.

## Reading system

- `ReaderShell` dismisses from the background only when a primary press starts and ends there without dragging. Text selection ending outside the paper must keep About, Resume and articles open; `e2e/writing-paper.spec.ts` covers this with real mouse input.
- Cascade layers rank in the order they are first named. Liquid Glass's hoisted `<style>` names `components` before index.css loads, which ranked Tailwind's base reset above every component class (`.article-prose` lost its margins and headings), so the root `Layout` hoists `@layer theme, base, components, utilities;` first (`<style precedence>`, ahead of the kit's).
- Articles, About and the resume share one reading system in `src/index.css`, measured from Apple Newsroom: `.reader-paper` (24px phone gutter with the reader's 20px viewport padding, 56px inset from 640px), `.reader-column` (34em measure, 17px body, 19px from 1024px), `.reader-title`, `.reader-meta` and `.article-prose`. Chinese keeps the sizes with taller line heights via `:lang(zh)`.
  - About renders synchronously into `.article-prose` via `src/lib/markdown/simple-markdown.ts`. Secondary text in documents uses `text-foreground1/65`, since `foreground2` fails contrast for reading copy. The standalone article page uses the same `px-5` viewport padding as `ReaderShell`, so both match the width `ReaderPaperLayout` measures.
- On the standalone article, `ArticlePageToolbar` uses ordinary back and language links styled with CSS. Only hover or focus mounts the optional tinted GlassLayer, without remounting a link or changing its focus; at rest the toolbar returns to the static CSS face. The canvas readers still use the GlassButton and GlassButtonGroup in ReaderShell.

## Card previews

- Card previews use ArticlePaper and article-prose at the reader's responsive width, then scale the entire paper into the fixed card frame.
  - The page bleeds past the card's sides (`ARTICLE_CARD_PREVIEW_INSET` is negative, -12): only its blank margins overhang, because the preview frame and the resume/About sheets paint no background of their own (the projection's paper surface does), so the text column fills more of the card.
  - `PaperCardProjection` clips its preview box and fades it out 10px above the card's bottom, since the card content keeps its own 360px height. Resume and About labels sit 8px in, and the page's blank top margin tucks 12px under them. Keep typography and spacing shared; never recreate a separate card layout.
  - ReaderPaperLayout measures the available width with the same reserved scrollbar gutter as the article reader; observers measure untransformed paper dimensions independently of canvas zoom. Article projections use the actual paper's aspect ratio and clip only during layout motion.
- Previews preserve a static prefix with inline formatting, headings, separators, lists, quotes and controlled local images, capped at 16 blocks, 4,000 Unicode characters and 256 nodes. Static `ArticleImage` imports (including aliases) support local image assets, literal dimensions and literal alt/title/className; dynamic props and unsupported MDX/media stop the prefix instead of skipping visible content.
  - Image URLs are generated as deduplicated Vite `?no-inline` imports, never inline asset data or MDX imports. Reuse ArticleImage's dimensions and styling; reserve the exact aspect ratio before loading. One IntersectionObserver per preview assigns image URLs only when they intersect the clipped viewport, because native lazy loading alone can prefetch hidden images in WebKit.
  - Keep native lazy/async loading, card-height clipping and the bottom fade. Canvas previews never load full MDX.

## Language switching

- Language switching (`LanguageMorph` around `ArticleSheet`) animates the blocks on screen in a ripple from the clicked button; Shift-click plays it 4× slower.
  - Blocks with a translation draft play like a translator at work (read, a pale word-for-word draft with candidate phrasings, then the final wording glides into the target's word order word by word, so lines keep wrapping (a word changing line slides off its old line and in along its new one, fading between, instead of cutting diagonally across the text; `travelKeyframes`), while its ink darkens, so motion and ink finish together; `translation-animator.ts`; Chinese drafts are set solid, and a block's drafts are kept within its final text's width by swapping the longest literals for their shortest phrasing, so drafts rarely need a line the paragraph lacks).
  - Each chunk carries the `lang` of the text it shows: the page's `lang` flips at once, and English set as Chinese wrapped a line longer.
  - A block's height glides straight from old to new while its leading, kept between the two languages' leadings, is chosen each frame so its lines fill that height; text that still needs more room grows the block, clipped while it catches up, never overlapping the next one; other blocks scramble character by character (`src/lib/text-scramble.ts`).
  - Drafts are committed per article in `src/content/articles/<slug>/drafts.json` (schema in `src/lib/translation-drafts.ts`: meaning chunks in Chinese order with `enOrder`, `enLiteral`/`cnLiteral` and alternates) and generated into lazily loaded modules (`src/content/generated/draft-loaders.ts`).
  - They are written once by hand or by an agent, never at build time: `node tools/translation-drafts.ts pairs <slug>` prints the text pairs to draft, `node tools/translation-drafts.ts check <slug> [file]` validates.
  - Drafts match blocks by exact text (whitespace ignored), so editing an article only makes the changed blocks fall back to the scramble; `content:generate` warns about stale or missing drafts and fails on malformed ones. Browser coverage is `e2e/article-language.spec.ts` (lands on the real text, holds the reader's paragraph, reverses midway, reduced motion).

## SEO and sharing

- SEO identity (site URL, title, description, profile links, schema.org Person) lives in `src/lib/site.ts`, shared by route `meta`, the ID-1 card and `tools/generate-sharing.ts`. Home, articles and 404 own their meta: canonical, Open Graph/Twitter, hreflang with `x-default`, JSON-LD (`WebSite`/`Person`, `BlogPosting`), and `noindex` on 404. Article descriptions come from the intro paragraphs before the first heading (cut at a sentence, else a word); override per locale with `description` in `meta.json`.
- The home page's prerendered HTML is only the canvas placeholder, so `PortfolioLoading` carries the intro, the work, a note on WebGPU (`src/router/home-intro.ts`, held to the resume and About by its test) and links to the resume and profiles, not the writing (the sitemap and `/llms.txt` list it). They fade in with the spinner after three seconds, or at once on keyboard focus: a normal load never shows them, and a page without JavaScript does. Keep them truly visible, not `sr-only`. Also, `HomeRoute` renders a visually hidden h1. Content generation also renders `public/apple-touch-icon.png` (ignored). The site's share image is the committed `public/og.jpg` (`SITE_IMAGE`, JPEG because not every link unfurler reads WebP); `/toronto` shares `public/toronto-og.jpg`; articles keep their generated title cards. Page titles join with a plain hyphen (`Title - Ricky Zhang`), not an em dash.
- `/llms.txt` (`src/router/llms.ts`) is the site in plain Markdown for language models, laid out as llmstxt.org asks: a prerendered route without a page, written from the resume, the articles and the Moss World projects, so it follows them. Keep it short and in English; it leaves out the resume's phone number and email.

## Fonts

- Both fonts are self-hosted and visual tests use the production faces. Allo (`src/assets/fonts/allo/`, OFL) keeps the Friendly upright file preloaded with `wght` 400–700, `opsz` 14–32, the four Latin obliques and all OpenType features (including `tnum`). Playpen Sans (`src/assets/fonts/playpen-sans/`, OFL) is a static 400 Latin subset for handwritten canvas labels; the stylesheet declares it without preloading it on articles.
- `tools/fonts` holds OFL-licensed build fonts for share PNGs, never served to browsers: Allo's static Regular and SemiBold from its release (`fonts/otf`), subset to Latin, the SemiBold's typographic family renamed to `Allo` so `font-weight: 600` finds it, and Noto Sans SC SemiBold subset to CJK ranges. resvg ignores variable axes, so fonts must be static instances, and it moves a whole mixed-script line to its fallback font, so the Noto file must keep no Latin glyphs.

## Deployment

- Deploy `dist/client` (Cloudflare Pages build output directory, not `dist`); assets have immutable caching through `public/_headers`, unknown routes return the generated 404 page with status 404.
- `edge/worker.ts` (`rickyzhang-edge`) is a Worker on zone routes in front of Pages, deployed by hand with `npx wrangler deploy --config edge/wrangler.toml` (Pages' Git build does not deploy it): `www.rickyzhang.me/*` 301s to the apex, and `rickyzhang.me/_v/*` serves Umami Cloud first-party (`/_v/s.js` from `cloud.umami.is`, `/_v/api/send` to `gateway.umami.is` with `X-Forwarded-For`, per Umami's ad-blocker guide). The root `Layout`'s script sets `data-host-url` to `/_v`: without it the tracker posts straight to `gateway.umami.is`. Analytics events live in `src/lib/analytics.ts`.
