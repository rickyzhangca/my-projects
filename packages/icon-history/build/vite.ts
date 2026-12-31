// What every archive's vite.config.ts shares.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";

const DATA = "/data/icons.json";

/**
 * Has the page name its data by contents (/data/icons.json?v=<hash>), which the app reads back from
 * the preload link. Google keeps what a page fetches for days whatever its headers say, and would
 * otherwise draw a new page with data from before it, which does not know the page.
 */
export const versionedData = () => {
  let file = "";
  return {
    name: "versioned-data",
    apply: "build" as const,
    configResolved: (config: { publicDir: string }) => {
      file = path.join(config.publicDir, DATA);
    },
    transformIndexHtml: {
      order: "post" as const,
      handler: (html: string) => {
        if (!html.includes(`href="${DATA}"`))
          throw new Error(`index.html does not preload ${DATA}`);
        const hash = createHash("sha256").update(readFileSync(file));
        const version = hash.digest("hex").slice(0, 12);
        return html.replace(`href="${DATA}"`, `href="${DATA}?v=${version}"`);
      },
    },
  };
};

/**
 * Google Tag Manager (which loads Google Analytics), in built pages only, and not run on a local
 * host (a preview of the build): only visits to the real site are counted. The prerendered pages are
 * made from the built shell, so they get it too.
 */
export const analytics = (id: string) => ({
  name: "gtm",
  apply: "build" as const,
  transformIndexHtml: () => [
    {
      tag: "script",
      injectTo: "head-prepend" as const,
      children: `if(!/^(localhost|127\\.0\\.0\\.1|\\[::1\\])$|\\.(localhost|test)$/.test(location.hostname))(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${id}');`,
    },
    {
      tag: "noscript",
      injectTo: "body-prepend" as const,
      children: `<iframe src="https://www.googletagmanager.com/ns.html?id=${id}" height="0" width="0" style="display:none;visibility:hidden"></iframe>`,
    },
  ],
});

// Every page needs all of it at once, so splitting saves nothing on a first visit; it is split by
// how often each part changes, so a deploy that changes only the site's own code leaves the
// libraries and the glass, already cached (immutable, see prerender/_headers), as they were.
export const build = {
  rolldownOptions: {
    output: {
      codeSplitting: {
        groups: [
          {
            name: "react",
            test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
            priority: 30,
          },
          // (Not the sheets' presentation, which @ui-sdk loads only when a sheet opens.)
          {
            name: "libs",
            test: (id: string) =>
              id.includes("node_modules") && !id.includes("sheet-presentation"),
            priority: 20,
          },
          {
            name: "glass",
            test: /packages[\\/]liquid-glass[\\/]/,
            priority: 10,
          },
        ],
      },
    },
  },
};

export const server = {
  // Thousands of generated images; nothing in them needs a reload.
  watch: {
    ignored: [
      "**/public/full/**",
      "**/public/thumbs/**",
      "**/public/mini/**",
      "**/public/layers/**",
      "**/public/data/**",
    ],
  },
};
