import type { RouteConfig } from "@react-router/dev/routes";
import { index, route } from "@react-router/dev/routes";

export default [
  index("home.tsx"),
  route("all", "all.tsx"),
  route("events/:slug", "event.tsx"),
  route("products/:slug", "product.tsx"),
  route("sitemap.xml", "sitemap.ts"),
  route("*", "not-found.tsx"),
] satisfies RouteConfig;
