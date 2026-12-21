# Apple Summary Slides

The "bento" summary slides Apple shows at the end of WWDC and its events, by event and by product. Served at https://apple-summary-slides.rickyzhang.me.

```sh
pnpm dev       # the site at http://localhost:5173
pnpm slides    # rewrite src/data/slides.json from ./slides
pnpm build     # prerender every page into dist/client
pnpm deploy    # build, then upload dist/client to Cloudflare Pages
```

The slides are Apple's and are not in this repository: the site loads them from Bunny CDN, and `./slides` and `public/og.webp` exist only on the machine that deploys.
