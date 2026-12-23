import { fileURLToPath } from "node:url";

import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig, lazyPlugins, type Plugin } from "vite-plus";

// Google Tag Manager (which loads Google Analytics), in built pages only, and not run on a local
// host (a preview of the build): only visits to the real site are counted. The prerendered pages are made from the built shell, so they get it too.
const GTM_ID = "GTM-5553MZXD";
const gtm: Plugin = {
  name: "gtm",
  apply: "build",
  transformIndexHtml: () => [
    {
      tag: "script",
      injectTo: "head-prepend",
      children: `if(!/^(localhost|127\\.0\\.0\\.1|\\[::1\\])$|\\.(localhost|test)$/.test(location.hostname))(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${GTM_ID}');`,
    },
    {
      tag: "noscript",
      injectTo: "body-prepend",
      children: `<iframe src="https://www.googletagmanager.com/ns.html?id=${GTM_ID}" height="0" width="0" style="display:none;visibility:hidden"></iframe>`,
    },
  ],
};

// https://vite.dev/config/
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  // Every page needs all of it at once, so splitting saves nothing on a first visit; it is split by
  // how often each part changes, so a deploy that changes only the site's own code leaves the
  // libraries and the glass, already cached (immutable, see public/_headers), as they were.
  build: {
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
              test: (id) =>
                id.includes("node_modules") &&
                !id.includes("sheet-presentation"),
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
  },
  server: {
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
  },
  // React Compiler (Babel; the plugin's own Rust port is still experimental): memoises components
  // and hooks automatically.
  plugins: lazyPlugins(() => [
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    tailwindcss(),
    gtm,
  ]),
});
