import type { Config } from "@react-router/dev/config";

import slides from "./src/data/slides.json" with { type: "json" };
import { encodeUrl } from "./src/lib/url.ts";

const paths = (key: "event" | "product", folder: string) => [
  ...new Set(slides.map((slide) => `/${folder}/${encodeUrl(slide[key])}`)),
];

export default {
  appDirectory: "src/router",
  buildDirectory: "dist",
  prerender: [
    "/",
    "/all",
    "/404",
    "/sitemap.xml",
    ...paths("event", "events"),
    ...paths("product", "products"),
  ],
  ssr: false,
} satisfies Config;
