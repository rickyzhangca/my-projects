import { useAtomValue } from "jotai";
import type { ReactNode } from "react";
import {
  Links,
  Meta,
  Scripts,
  ScrollRestoration,
  useLocation,
} from "react-router";

import { cursorModeAtom, DEFAULT_CURSOR_MODE } from "@/context/atoms";

import {
  CSS_LAYER_ORDER,
  NOCTURNE_FIRST_PAINT,
  NOCTURNE_FIRST_PAINT_STYLE,
} from "./root-first-paint";

/** The document shell every route renders into. */
export function Layout({ children }: { children: ReactNode }) {
  const cursorMode = useAtomValue(cursorModeAtom);
  const { pathname } = useLocation();
  return (
    <html
      data-cursor-mode={
        cursorMode === DEFAULT_CURSOR_MODE ? undefined : cursorMode
      }
      lang={pathname.startsWith("/writing/cn/") ? "zh-CN" : "en"}
      suppressHydrationWarning
    >
      <head>
        <meta charSet="utf-8" />
        <meta content="width=device-width, initial-scale=1" name="viewport" />
        <link href="/favicon.ico" rel="icon" sizes="any" />
        <link href="/fav.svg" rel="icon" type="image/svg+xml" />
        <link
          href="/favicon-48x48.png"
          rel="icon"
          sizes="48x48"
          type="image/png"
        />
        <link href="/apple-touch-icon.png" rel="apple-touch-icon" />
        {/* Cascade layers rank in the order they are first named. Liquid
            Glass's stylesheet names `components` and React hoists it above
            index.css, which put Tailwind's base reset over every component
            class (`.article-prose` lost its margins and headings). Hoisted
            first, this keeps Tailwind's order. */}
        <style href="css-layer-order" precedence="css-layer-order">
          {CSS_LAYER_ORDER}
        </style>
        <style>{NOCTURNE_FIRST_PAINT_STYLE}</style>
        <script>{NOCTURNE_FIRST_PAINT}</script>
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
        {/* Umami Cloud through our own origin (`edge/worker.ts`), so ad
            blockers keep it and events reach the proxy, not the gateway. */}
        <script
          data-domains="rickyzhang.me"
          data-host-url="https://rickyzhang.me/_v"
          data-website-id="25b8f93a-5e0e-4742-bf49-acd6f31a9dcc"
          defer
          src="https://rickyzhang.me/_v/s.js"
        />
      </body>
    </html>
  );
}
