# Apple Summary Slides

The "bento" summary slides Apple shows at the end of WWDC and its events, by event and by product. Served at https://apple-summary-slides.rickyzhang.me.

```sh
pnpm dev                                  # the site at http://localhost:5173
pnpm slides ~/Downloads/*.webp            # upload new slides, then rewrite src/data/slides.json
pnpm slides --to events "WWDC 2027.webp"  # upload a thumbnail (or --to products)
pnpm slides                               # rewrite src/data/slides.json from the CDN
pnpm build                                # prerender every page into dist/client
pnpm deploy                               # build, then upload dist/client to Cloudflare Pages
```

Adding slides: name each `[Event]-[Product]-[Title].webp`, run `pnpm slides` on them, add a thumbnail if it says one is missing, then commit `src/data/slides.json`.

The images are Apple's and are not in this repository. They live on Bunny Storage (zone `apple-summary-slides-images`), which `pnpm slides` reaches with the `bunny` CLI (`bunny login` once).
