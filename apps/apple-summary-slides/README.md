# Apple Summary Slides

The "bento" summary slides Apple shows at the end of WWDC and its events, by event and by product. Served at https://apple-summary-slides.rickyzhang.me.

```sh
pnpm dev         # the site at http://localhost:5173
pnpm slides      # rewrite src/data/slides.json from public/slides, and list what is missing
pnpm build       # prerender every page into dist/client
pnpm run deploy  # build, then upload dist/client to Cloudflare Pages
```

Adding slides: put each in `public/slides/` as `[Event]-[Product]-[Title].webp`, run `pnpm slides`, add the thumbnails (`public/events/`, `public/products/`) and text it says are missing, then commit it all. Browsers keep an image for 30 days, so give a replaced one a new name.

Two files in `src/data/` are written by hand, for search engines and people who cannot see the images: `alts.json` has what each slide shows (its alt text, keyed `<Event>/<Title>`), and `summaries.json` has the text at the top of each event page. An event's `lead` is also the page's meta description, so keep it one sentence under about 165 characters.

The images are Apple's. They are committed here and served with the site.
